import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured, pauseCloudAutomations, resumeCloudAutomations } from '../lib/supabase';
import { api } from '../lib/api';
import { PLAN_CONFIGS, normalizePlanTier, getSidebarRoleLabel } from '../lib/plans';
import type { PlanTier, PlanConfig } from '../lib/plans';

export const ADMIN_EMAIL = 'brenooodesena@gmail.com';

export interface DbUser {
  id: string;
  email: string;
  name: string | null;
  role: 'admin' | 'user';
  organization_id: string;
  plan?: PlanTier;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  dbUser: DbUser | null;
  isAdmin: boolean;
  plan: PlanTier;
  planConfig: PlanConfig;
  displayRole: string;
  loading: boolean;
  isConfigured: boolean;
  signInWithGoogle: () => Promise<{ data?: any; error: any }>;
  signInWithGoogleIdToken: (idToken: string) => Promise<{ data?: any; error: any }>;
  signInWithFacebook: () => Promise<{ data?: any; error: any }>;
  signInWithEmail: (email: string, password: string) => Promise<{ data?: any; error: any }>;
  signUpWithEmail: (email: string, password: string, fullName?: string) => Promise<{ data?: any; error: any }>;
  syncDatabaseUser: (overrideUser?: any) => Promise<DbUser | null>;
  updateAvatar: (avatarUrl: string) => Promise<{ success: boolean; error?: any }>;
  updateProfileName: (fullName: string) => Promise<{ success: boolean; error?: any }>;
  loginAsLocalAdmin: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [dbUser, setDbUser] = useState<DbUser | null>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('bexly_current_user');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {}
      }
    }
    return null;
  });
  const [loading, setLoading] = useState(true);

  const createLocalAdminUser = (): { user: User; dbUser: DbUser } => {
    const adminUser: User = {
      id: 'usr_admin_breno',
      app_metadata: { provider: 'email' },
      user_metadata: {
        full_name: 'Breno Silva',
        name: 'Breno Silva',
        bexly_account_created: true,
      },
      aud: 'authenticated',
      confirmation_sent_at: '',
      recovery_sent_at: '',
      email_change_sent_at: '',
      new_email: '',
      invited_at: '',
      action_link: '',
      email: ADMIN_EMAIL,
      phone: '',
      created_at: new Date().toISOString(),
      confirmed_at: new Date().toISOString(),
      email_confirmed_at: new Date().toISOString(),
      phone_confirmed_at: '',
      last_sign_in_at: new Date().toISOString(),
      role: 'authenticated',
      updated_at: new Date().toISOString(),
    };

    const adminDbUser: DbUser = {
      id: 'usr_admin_breno',
      email: ADMIN_EMAIL,
      name: 'Breno Silva',
      role: 'admin',
      organization_id: 'org_breno_default',
      plan: 'black',
    };

    return { user: adminUser, dbUser: adminDbUser };
  };

  const loginAsLocalAdmin = () => {
    const { user: adminUser, dbUser: adminDbUser } = createLocalAdminUser();
    if (typeof window !== 'undefined') {
      localStorage.setItem('bexly_local_user', JSON.stringify(adminUser));
      localStorage.setItem('bexly_current_user', JSON.stringify(adminDbUser));
    }
    setDbUser(adminDbUser);
    setUser(applyCustomAvatar(adminUser));
  };

  const syncDatabaseUser = async (u?: User | null): Promise<DbUser | null> => {
    const targetUser = u || user;
    if (!targetUser?.email) return null;
    try {
      const res = await api.syncUser({
        id: targetUser.id,
        email: targetUser.email,
        name: targetUser.user_metadata?.full_name || targetUser.email.split('@')[0],
      });
      if (res?.user) {
        setDbUser(res.user);
        if (typeof window !== 'undefined') {
          localStorage.setItem('bexly_current_user', JSON.stringify(res.user));
        }
        return res.user;
      }
    } catch (err) {
      console.warn('[AuthContext] Falha ao sincronizar usuário no banco Bexly:', err);
    }
    return null;
  };

  const applyCustomAvatar = (u: User | null): User | null => {
    if (!u) return null;
    if (typeof window === 'undefined') return u;
    const customAvatar = (u.id && localStorage.getItem(`bexly_avatar_${u.id}`)) || localStorage.getItem('bexly_custom_avatar');
    const customName = (u.id && localStorage.getItem(`bexly_name_${u.id}`)) || localStorage.getItem('bexly_custom_name');
    if (!customAvatar && !customName) return u;
    return {
      ...u,
      user_metadata: {
        ...u.user_metadata,
        ...(customAvatar ? { avatar_url: customAvatar, picture: customAvatar } : {}),
        ...(customName ? { full_name: customName, name: customName } : {}),
      },
    };
  };

  const updateProfileName = async (fullName: string): Promise<{ success: boolean; error?: any }> => {
    const trimmed = fullName.trim();
    if (!trimmed) {
      return { success: false, error: new Error('Informe um nome válido.') };
    }
    try {
      if (typeof window !== 'undefined') {
        if (user?.id) {
          localStorage.setItem(`bexly_name_${user.id}`, trimmed);
        }
        localStorage.setItem('bexly_custom_name', trimmed);

        const localUserStr = localStorage.getItem('bexly_local_user');
        if (localUserStr) {
          try {
            const parsed = JSON.parse(localUserStr);
            parsed.user_metadata = { ...parsed.user_metadata, full_name: trimmed, name: trimmed };
            localStorage.setItem('bexly_local_user', JSON.stringify(parsed));
          } catch {}
        }

        const currentUserStr = localStorage.getItem('bexly_current_user');
        if (currentUserStr) {
          try {
            const parsedDb = JSON.parse(currentUserStr);
            parsedDb.name = trimmed;
            localStorage.setItem('bexly_current_user', JSON.stringify(parsedDb));
          } catch {}
        }
      }

      if (isSupabaseConfigured) {
        supabase.auth.updateUser({
          data: {
            full_name: trimmed,
            name: trimmed,
          },
        }).catch((err) => console.warn('[AuthContext] Falha ao sincronizar nome no Supabase:', err));
      }

      setUser((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          user_metadata: {
            ...prev.user_metadata,
            full_name: trimmed,
            name: trimmed,
          },
        };
      });

      setDbUser((prev) => (prev ? { ...prev, name: trimmed } : prev));

      return { success: true };
    } catch (err: any) {
      console.error('[AuthContext] Erro ao atualizar nome de perfil:', err);
      return { success: false, error: err };
    }
  };

  const updateAvatar = async (avatarUrl: string): Promise<{ success: boolean; error?: any }> => {
    try {
      if (typeof window !== 'undefined') {
        if (user?.id) {
          localStorage.setItem(`bexly_avatar_${user.id}`, avatarUrl);
        }
        localStorage.setItem('bexly_custom_avatar', avatarUrl);
      }

      // Atualiza metadados no Supabase Auth se estiver online/configurado
      if (isSupabaseConfigured) {
        supabase.auth.updateUser({
          data: {
            avatar_url: avatarUrl,
            picture: avatarUrl,
          },
        }).catch((err) => console.warn('[AuthContext] Falha ao sincronizar avatar no Supabase:', err));
      }

      setUser((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          user_metadata: {
            ...prev.user_metadata,
            avatar_url: avatarUrl,
            picture: avatarUrl,
          },
        };
      });

      return { success: true };
    } catch (err: any) {
      console.error('[AuthContext] Erro ao atualizar avatar:', err);
      return { success: false, error: err };
    }
  };

  useEffect(() => {
    // 1. Obter sessão inicial
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      let currentUser = applyCustomAvatar(session?.user ?? null);
      if (!currentUser && typeof window !== 'undefined') {
        const localUserStr = localStorage.getItem('bexly_local_user');
        if (localUserStr) {
          try {
            currentUser = applyCustomAvatar(JSON.parse(localUserStr));
          } catch {}
        }
      }
      setUser(currentUser);
      if (currentUser) {
        syncDatabaseUser(currentUser);
        resumeCloudAutomations().catch(() => {});
      }
      setLoading(false);
    }).catch((err) => {
      console.error('[AuthContext] Erro ao recuperar sessão:', err);
      if (typeof window !== 'undefined') {
        const localUserStr = localStorage.getItem('bexly_local_user');
        if (localUserStr) {
          try {
            setUser(applyCustomAvatar(JSON.parse(localUserStr)));
          } catch {}
        }
      }
      setLoading(false);
    });

    // 2. Ouvir mudanças no estado de autenticação (OAuth callback, refresh, logout)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      let currentUser = applyCustomAvatar(session?.user ?? null);
      if (!currentUser && typeof window !== 'undefined') {
        const localUserStr = localStorage.getItem('bexly_local_user');
        if (localUserStr) {
          try {
            currentUser = applyCustomAvatar(JSON.parse(localUserStr));
          } catch {}
        }
      }
      setUser(currentUser);
      if (currentUser) {
        syncDatabaseUser(currentUser);
        resumeCloudAutomations().catch(() => {});
      } else {
        setDbUser(null);
        if (typeof window !== 'undefined') {
          localStorage.removeItem('bexly_current_user');
          localStorage.removeItem('bexly_local_user');
        }
      }
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const signInWithGoogle = async () => {
    if (!isSupabaseConfigured) {
      return {
        error: new Error(
          'Supabase ainda não configurado. Por favor, adicione sua VITE_SUPABASE_ANON_KEY no arquivo .env.'
        ),
      };
    }

    const redirectUrl = `${window.location.origin}/auth/callback`;

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUrl,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    });

    return { data, error };
  };

  const signInWithGoogleIdToken = async (idToken: string) => {
    if (!isSupabaseConfigured) {
      return {
        error: new Error(
          'Supabase ainda não configurado. Por favor, adicione sua VITE_SUPABASE_ANON_KEY no arquivo .env.'
        ),
      };
    }

    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
    });

    return { data, error };
  };

  const signInWithFacebook = async () => {
    if (!isSupabaseConfigured) {
      return {
        error: new Error(
          'Supabase ainda não configurado. Por favor, adicione sua VITE_SUPABASE_ANON_KEY no arquivo .env.'
        ),
      };
    }

    const redirectUrl = `${window.location.origin}/auth/callback`;

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'facebook',
      options: {
        redirectTo: redirectUrl,
      },
    });

    return { data, error };
  };

  const signInWithEmail = async (email: string, password: string) => {
    const isLocalhost = typeof window !== 'undefined' && (
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.endsWith('.local')
    );

    if (!isSupabaseConfigured) {
      if (isLocalhost) {
        loginAsLocalAdmin();
        const { user: u } = createLocalAdminUser();
        return { data: { user: u, session: null }, error: null };
      }
      return {
        error: new Error(
          'Supabase ainda não configurado. Por favor, adicione sua VITE_SUPABASE_ANON_KEY no arquivo .env.'
        ),
      };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (data?.user) {
        await syncDatabaseUser(data.user);
        return { data, error: null };
      }

      // Se falhar e estiver em ambiente local, concede acesso como administrador local
      if (error && isLocalhost) {
        console.warn('[AuthContext] Login Supabase falhou no localhost. Ativando sessão de administrador local:', error);
        loginAsLocalAdmin();
        const { user: u } = createLocalAdminUser();
        return { data: { user: u, session: null }, error: null };
      }

      return { data, error };
    } catch (err: any) {
      if (isLocalhost) {
        loginAsLocalAdmin();
        const { user: u } = createLocalAdminUser();
        return { data: { user: u, session: null }, error: null };
      }
      return { data: null, error: err };
    }
  };

  const signUpWithEmail = async (email: string, password: string, fullName?: string) => {
    if (!isSupabaseConfigured) {
      return {
        error: new Error(
          'Supabase ainda não configurado. Por favor, adicione sua VITE_SUPABASE_ANON_KEY no arquivo .env.'
        ),
      };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
      },
    });

    // Registra imediatamente o usuário e cria sua organização isolada no banco de dados Bexly
    if (data?.user) {
      await syncDatabaseUser(data.user);
    }

    return { data, error };
  };

  const signOut = async () => {
    try {
      await pauseCloudAutomations();
    } catch {}
    try {
      await supabase.auth.signOut();
    } catch {}
    setUser(null);
    setSession(null);
    setDbUser(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('bexly_current_user');
      localStorage.removeItem('bexly_local_user');
    }
  };

  const isAdmin = Boolean(
    dbUser?.role === 'admin' ||
    user?.email?.toLowerCase() === ADMIN_EMAIL
  );

  const rawPlan =
    dbUser?.plan ||
    (user?.user_metadata?.plan as string | undefined) ||
    (user?.app_metadata?.plan as string | undefined) ||
    null;

  const plan: PlanTier = normalizePlanTier(rawPlan, isAdmin);
  const planConfig: PlanConfig = PLAN_CONFIGS[plan];
  const displayRole: string = getSidebarRoleLabel(plan, isAdmin);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        dbUser,
        isAdmin,
        plan,
        planConfig,
        displayRole,
        loading,
        isConfigured: isSupabaseConfigured,
        signInWithGoogle,
        signInWithGoogleIdToken,
        signInWithFacebook,
        signInWithEmail,
        signUpWithEmail,
        syncDatabaseUser,
        updateAvatar,
        updateProfileName,
        loginAsLocalAdmin,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de um AuthProvider');
  }
  return context;
};
