import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { api } from '../lib/api';

function saveConnectedAccountToStorage(acc: any) {
  const userRaw = localStorage.getItem('bexly_current_user');
  let currentUserId = 'guest';
  try {
    currentUserId = userRaw ? JSON.parse(userRaw)?.id || 'guest' : 'guest';
  } catch {
    currentUserId = 'guest';
  }
  const prefix = `bexly_u_${currentUserId}_`;

  const parseList = (raw: string | null) => {
    try {
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const existing: any[] = [];
  const candidates = [
    ...parseList(localStorage.getItem(`${prefix}ig_accounts`)),
    ...parseList(localStorage.getItem('bexly_ig_accounts')),
  ];

  // Include legacy single-account entry if present
  [localStorage.getItem(`${prefix}ig_account`), localStorage.getItem('bexly_ig_account')].forEach((rawSingle) => {
    if (!rawSingle) return;
    try {
      const parsedSingle = JSON.parse(rawSingle);
      if (parsedSingle?.username) candidates.push(parsedSingle);
    } catch {}
  });

  candidates.forEach((item) => {
    if (!item?.username) return;
    const sameIdx = existing.findIndex(
      (e) => e.id === item.id || String(e.username).toLowerCase() === String(item.username).toLowerCase()
    );
    if (sameIdx === -1) existing.push(item);
  });

  const accUsername = String(acc.username || '').toLowerCase();
  const matchIdx = existing.findIndex(
    (e) => e.id === acc.id || (accUsername && String(e.username).toLowerCase() === accUsername)
  );
  if (matchIdx >= 0) {
    existing[matchIdx] = { ...existing[matchIdx], ...acc };
  } else {
    existing.push(acc);
  }

  localStorage.setItem('bexly_ig_accounts', JSON.stringify(existing));
  localStorage.setItem(`${prefix}ig_accounts`, JSON.stringify(existing));
  localStorage.setItem('bexly_ig_active_account_id', String(acc.id));
  localStorage.setItem(`${prefix}ig_active_account_id`, String(acc.id));
  localStorage.setItem('bexly_ig_account', JSON.stringify(acc));
  localStorage.setItem(`${prefix}ig_account`, JSON.stringify(acc));
  if (acc.accessToken) {
    localStorage.setItem('bexly_meta_access_token', acc.accessToken);
    localStorage.setItem(`${prefix}meta_access_token`, acc.accessToken);
  }
}

export default function InstagramCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const accParam = searchParams.get('acc');
    if (accParam) {
      try {
        const parsedAcc = JSON.parse(decodeURIComponent(accParam));
        saveConnectedAccountToStorage(parsedAcc);
        setStatus('success');
        setTimeout(() => {
          navigate('/marketing?connected=true');
        }, 1200);
        return;
      } catch (err) {
        console.warn('Erro ao processar conta recebida:', err);
      }
    }

    const code = searchParams.get('code');
    const state = searchParams.get('state');

    // 1. If this OAuth flow was initiated from localhost, bounce back to localhost immediately
    if (state && code) {
      try {
        const decoded = JSON.parse(atob(state));
        if (decoded.origin && decoded.origin.includes('localhost') && !window.location.origin.includes('localhost')) {
          window.location.href = `${decoded.origin}/integrations/instagram/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`;
          return;
        }
      } catch (e) {
        console.warn('Erro ao decodificar state:', e);
      }
    }

    const error = searchParams.get('error');
    const errorDescription = searchParams.get('error_description');

    if (error) {
      setStatus('error');
      setErrorMessage(errorDescription || 'Autorização cancelada ou recusada pelo usuário.');
      return;
    }

    if (!code) {
      setStatus('error');
      setErrorMessage('Nenhum código de autorização foi retornado pela Meta.');
      return;
    }

    async function handleExchange() {
      try {
        const res = await api.handleCallback(code!, state || undefined);
        if (res && res.success && res.account) {
          const normalizedAccount = {
            ...res.account,
            profilePictureUrl: res.account.profilePictureUrl || res.account.profile_picture_url || '',
            followersCount: res.account.followersCount ?? res.account.followers_count ?? 0,
            mediaCount: res.account.mediaCount ?? res.account.media_count ?? 0,
            connectionStatus: 'connected',
          };
          saveConnectedAccountToStorage(normalizedAccount);

          // If the OAuth flow was triggered from localhost, bounce back to localhost seamlessly
          let targetOrigin = '';
          if (state) {
            try {
              const decoded = JSON.parse(atob(state));
              if (decoded.origin && decoded.origin.includes('localhost')) {
                targetOrigin = decoded.origin;
              }
            } catch {}
          }

          if (targetOrigin && window.location.origin !== targetOrigin) {
            window.location.href = `${targetOrigin}/integrations/instagram/callback?acc=${encodeURIComponent(JSON.stringify(normalizedAccount))}`;
            return;
          }

          setStatus('success');
          setTimeout(() => {
            navigate('/marketing?connected=true');
          }, 1500);
          return;
        }
        throw new Error(res?.message || 'A Meta não retornou os dados da conta.');
      } catch (err: any) {
        setStatus('error');
        setErrorMessage(
          err.response?.data?.message || err.message || 'Falha ao vincular conta oficial do Instagram com a Meta.'
        );
      }
    }

    handleExchange();
  }, [searchParams, navigate]);

  return (
    <div className="min-h-screen bg-[#07090E] flex items-center justify-center p-6 text-white">
      <div className="max-w-md w-full bg-[#0D111A] border border-white/10 rounded-2xl p-8 text-center shadow-2xl relative overflow-hidden">
        {/* Glow background */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-pink-600/20 rounded-full blur-3xl pointer-events-none" />

        {status === 'loading' && (
          <div className="space-y-4">
            <div className="w-16 h-16 rounded-full bg-purple-500/10 border border-purple-500/20 flex items-center justify-center mx-auto">
              <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
            </div>
            <h2 className="text-xl font-bold tracking-tight">Conectando ao Instagram...</h2>
            <p className="text-sm text-gray-400">
              Estamos validando suas credenciais oficiais com a Meta e configurando seus webhooks com segurança.
            </p>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-white">Conta conectada com sucesso!</h2>
            <p className="text-sm text-gray-400">
              Seu perfil profissional foi integrado. Redirecionando para o painel de automações...
            </p>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-4">
            <div className="w-16 h-16 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8 text-rose-400" />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-white">Erro na integração</h2>
            <p className="text-sm text-rose-300/90 bg-rose-500/10 border border-rose-500/20 p-3 rounded-lg text-left text-xs font-mono">
              {errorMessage}
            </p>
            <button
              onClick={() => navigate('/marketing')}
              className="w-full mt-4 py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition"
            >
              Voltar para o Marketing
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
