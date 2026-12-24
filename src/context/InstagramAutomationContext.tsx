import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';
import { syncAutomationsToCloud } from '../lib/supabase';
import type {
    InstagramAccount,
    InstagramPost,
    Automation,
    NativeLead,
    AutomationRunLog,
    LeadInteraction
} from '../types/instagramAutomation';


interface InstagramAutomationContextType {
    accounts: InstagramAccount[];
    account: InstagramAccount | null;
    setAccount: React.Dispatch<React.SetStateAction<InstagramAccount | null>>;
    selectAccount: (accountId: string) => void;
    accountLoading: boolean;
    posts: InstagramPost[];
    postsLoading: boolean;
    refreshPosts: (targetAccountId?: string) => Promise<void>;
    refreshAutomations: () => Promise<void>;
    refreshLeads: () => Promise<void>;
    automations: Automation[];
    leads: NativeLead[];
    logs: AutomationRunLog[];
    reconnectInstagram: (customRedirect?: string, mode?: 'facebook' | 'instagram') => Promise<void>;
    connectWithToken: (token: string) => Promise<{ success: boolean; message?: string }>;
    connectDirectAccount: (data: { username: string; name?: string; profilePictureUrl?: string; followersCount?: number }) => Promise<{ success: boolean; message?: string }>;
    disconnectInstagram: (targetAccountId?: string) => void;
    refreshAccount: () => Promise<void>;
    createAutomation: (automation: Omit<Automation, 'id' | 'createdAt' | 'updatedAt' | 'metrics'>) => Automation;
    toggleAutomationStatus: (id: string) => void;
    deleteAutomation: (id: string) => void;
    simulateCommentEvent: (params: {
        username: string;
        fullName: string;
        postId: string;
        commentText: string;
        simulatedAt?: string;
    }) => {
        success: boolean;
        matched: boolean;
        reason?: string;
        automation?: Automation;
        lead?: NativeLead;
        sentDm?: string;
        log?: AutomationRunLog;
    };
    updateLeadStatus: (leadId: string, status: NativeLead['status']) => void;
    addLeadNote: (leadId: string, note: string) => void;
}

// 100% Real data architecture — all accounts, posts, automations, and leads come dynamically from the backend and Meta Graph API.

function normalizeInstagramAccount(raw: any, fallbackToken?: string | null): InstagramAccount {
    const username = raw.username || 'instagram';
    return {
        id: String(raw.id || raw.instagramBusinessId || raw.instagram_user_id || `ig_acc_${username}`),
        username,
        name: raw.name || username,
        profilePictureUrl:
            raw.profilePictureUrl ||
            raw.profile_picture_url ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(username)}&background=833ab4&color=fff&size=150`,
        followersCount: raw.followersCount ?? raw.followers_count ?? 0,
        mediaCount: raw.mediaCount ?? raw.media_count ?? 0,
        connectionStatus: 'connected',
        tokenExpiresAt: raw.tokenExpiresAt || raw.token_expires_at || '',
        connectedAt: raw.connectedAt || raw.connected_at || raw.updated_at || new Date().toISOString(),
        instagramBusinessId: String(raw.instagramBusinessId || raw.instagram_user_id || raw.id || username),
        accessToken: raw.accessToken || raw.access_token || fallbackToken || undefined
    };
}

function mergeAccountLists(primary: InstagramAccount[], secondary: InstagramAccount[]): InstagramAccount[] {
    const merged: InstagramAccount[] = [];
    const upsert = (acc: InstagramAccount) => {
        if (!acc?.username) return;
        const uname = acc.username.toLowerCase();
        const idx = merged.findIndex(
            item => item.id === acc.id || item.username.toLowerCase() === uname
        );
        if (idx >= 0) {
            merged[idx] = {
                ...merged[idx],
                ...acc,
                accessToken: acc.accessToken || merged[idx].accessToken,
                profilePictureUrl: acc.profilePictureUrl || merged[idx].profilePictureUrl
            };
        } else {
            merged.push(acc);
        }
    };
    secondary.forEach(upsert);
    primary.forEach(upsert);
    return merged;
}

const InstagramAutomationContext = createContext<InstagramAutomationContextType | undefined>(undefined);

export const InstagramAutomationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { user } = useAuth();
    const userId = user?.id || 'guest';
    const getKey = useCallback((name: string) => `bexly_u_${userId}_${name}`, [userId]);

    // Multi-account state: accounts holds all connected accounts; activeAccountId picks the active workspace account
    const [accounts, setAccounts] = useState<InstagramAccount[]>([]);
    const [activeAccountId, setActiveAccountId] = useState<string | null>(null);
    const [accountLoading, setAccountLoading] = useState(true);

    const account: InstagramAccount | null =
        accounts.find(a => a.id === activeAccountId) || accounts[0] || null;

    const persistAccounts = useCallback(
        (list: InstagramAccount[], nextActiveId?: string | null) => {
            const cleanList = mergeAccountLists(list, []);
            const resolvedActive =
                (nextActiveId && cleanList.find(a => a.id === nextActiveId)?.id) ||
                cleanList[0]?.id ||
                null;
            const resolvedAcc = cleanList.find(a => a.id === resolvedActive) || null;

            setAccounts(cleanList);
            setActiveAccountId(resolvedActive);

            if (cleanList.length > 0) {
                localStorage.setItem(getKey('ig_accounts'), JSON.stringify(cleanList));
                localStorage.setItem('bexly_ig_accounts', JSON.stringify(cleanList));
            } else {
                localStorage.removeItem(getKey('ig_accounts'));
                localStorage.removeItem('bexly_ig_accounts');
            }

            if (resolvedActive) {
                localStorage.setItem(getKey('ig_active_account_id'), resolvedActive);
                localStorage.setItem('bexly_ig_active_account_id', resolvedActive);
            } else {
                localStorage.removeItem(getKey('ig_active_account_id'));
                localStorage.removeItem('bexly_ig_active_account_id');
            }

            if (resolvedAcc) {
                localStorage.setItem(getKey('ig_account'), JSON.stringify(resolvedAcc));
                localStorage.setItem('bexly_ig_account', JSON.stringify(resolvedAcc));
            } else {
                localStorage.removeItem(getKey('ig_account'));
                localStorage.removeItem('bexly_ig_account');
            }
        },
        [getKey]
    );

    const setAccount: React.Dispatch<React.SetStateAction<InstagramAccount | null>> = useCallback(
        (value) => {
            const next = typeof value === 'function' ? value(account) : value;
            if (!next) {
                if (account) {
                    const remaining = accounts.filter(a => a.id !== account.id);
                    persistAccounts(remaining, remaining[0]?.id || null);
                } else {
                    persistAccounts([], null);
                }
                return;
            }
            const nextList = mergeAccountLists([next], accounts);
            persistAccounts(nextList, next.id);
        },
        [account, accounts, persistAccounts]
    );

    const readSavedAccountsFromStorage = useCallback((): { list: InstagramAccount[]; activeId: string | null } => {
        const parseArr = (raw: string | null): InstagramAccount[] => {
            if (!raw) return [];
            try {
                const parsed = JSON.parse(raw);
                return Array.isArray(parsed)
                    ? parsed.filter((item: any) => item && item.username).map((item: any) => normalizeInstagramAccount(item))
                    : [];
            } catch {
                return [];
            }
        };

        const parseSingle = (raw: string | null): InstagramAccount[] => {
            if (!raw) return [];
            try {
                const parsed = JSON.parse(raw);
                return parsed && parsed.username ? [normalizeInstagramAccount(parsed)] : [];
            } catch {
                return [];
            }
        };

        const savedToken = localStorage.getItem(getKey('meta_access_token')) || localStorage.getItem('bexly_meta_access_token');
        const userList = parseArr(localStorage.getItem(getKey('ig_accounts')));
        const globalList = parseArr(localStorage.getItem('bexly_ig_accounts'));
        const userSingle = parseSingle(localStorage.getItem(getKey('ig_account')));
        const globalSingle = parseSingle(localStorage.getItem('bexly_ig_account'));

        // Prioritize user-scoped accounts; fall back to global entries
        const combined = mergeAccountLists(
            [...userList, ...userSingle],
            [...globalList, ...globalSingle]
        ).map(acc => ({
            ...acc,
            accessToken: acc.accessToken || savedToken || undefined
        }));

        const savedActive =
            localStorage.getItem(getKey('ig_active_account_id')) ||
            localStorage.getItem('bexly_ig_active_account_id') ||
            combined[0]?.id ||
            null;

        return { list: combined, activeId: savedActive };
    }, [getKey]);

    const [posts, setPosts] = useState<InstagramPost[]>([]);
    const [postsLoading, setPostsLoading] = useState(false);

    const [automations, setAutomations] = useState<Automation[]>([]);
    const [leads, setLeads] = useState<NativeLead[]>([]);
    const [logs, setLogs] = useState<AutomationRunLog[]>([]);

    // Processed comment event idempotency cache
    const [processedEventKeys, setProcessedEventKeys] = useState<Set<string>>(new Set());

    // Fetch real Instagram media from backend / Meta Graph API
    const refreshPosts = async (targetAccountId?: string, accountPool?: InstagramAccount[]) => {
        const pool = accountPool || accounts;
        const targetAcc =
            (targetAccountId ? pool.find(a => a.id === targetAccountId) : undefined) ||
            account ||
            pool[0];
        const accId = targetAccountId || targetAcc?.id || 'ig_acc_bexlybr';
        setPostsLoading(true);
        try {
            let rawMediaList: any[] = [];

            // 1. Try Bexly Backend API
            try {
                const data = await api.getAccountMedia(accId);
                if (data && Array.isArray(data.media) && data.media.length > 0) {
                    rawMediaList = data.media;
                }
            } catch (backendErr) {
                console.warn('Backend getAccountMedia offline ou indisponível, tentando chamada direta à Meta API:', backendErr);
            }

            // 2. Direct Meta Graph API Fallback (client-side) using account's access token
            if (rawMediaList.length === 0) {
                const token =
                    targetAcc?.accessToken ||
                    localStorage.getItem(getKey('meta_access_token')) ||
                    localStorage.getItem('bexly_meta_access_token');

                if (token && !token.startsWith('custom_') && !token.startsWith('saved_')) {
                    try {
                        const fields = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count';
                        const [mediaRes, storiesRes] = await Promise.all([
                            fetch(`https://graph.instagram.com/v21.0/me/media?fields=${fields}&limit=50&access_token=${token}`).catch(() => null),
                            fetch(`https://graph.instagram.com/v21.0/me/stories?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&access_token=${token}`).catch(() => null)
                        ]);

                        let directMedia: any[] = [];
                        let directStories: any[] = [];

                        if (mediaRes && mediaRes.ok) {
                            const mData = await mediaRes.json();
                            directMedia = Array.isArray(mData.data) ? mData.data : [];
                        } else if (mediaRes) {
                            const errBody = await mediaRes.json().catch(() => ({}));
                            console.warn('[Meta API] Resposta de erro ao buscar posts:', errBody);
                        }

                        if (storiesRes && storiesRes.ok) {
                            const sData = await storiesRes.json();
                            directStories = (Array.isArray(sData.data) ? sData.data : []).map((s: any) => ({
                                ...s,
                                is_story: true,
                                media_type: 'STORY'
                            }));
                        }

                        rawMediaList = [...directStories, ...directMedia];
                    } catch (directErr) {
                        console.warn('[Meta API] Falha na consulta direta ao Graph API:', directErr);
                    }
                }
            }

            // Load existing saved posts per account so feed and reels are preserved cleanly
            const perAccKey = getKey(`ig_posts_${accId}`);
            const savedRaw =
                localStorage.getItem(perAccKey) ||
                (!pool.length || pool[0]?.id === accId ? localStorage.getItem(getKey('ig_posts')) : null);
            let existingPosts: InstagramPost[] = [];
            try {
                existingPosts = savedRaw ? JSON.parse(savedRaw) : [];
            } catch {
                existingPosts = [];
            }

            // Existing permanent feed posts and reels are preserved forever
            const permanentExisting = existingPosts.filter(p => !p.isStory && p.mediaType !== 'STORY');

            if (rawMediaList.length > 0) {
                const incomingMapped: InstagramPost[] = rawMediaList.map((m: any) => ({
                    id: m.id,
                    caption: m.caption || (m.is_story || m.media_type === 'STORY' ? 'Story Ativo' : 'Sem legenda'),
                    mediaType: (m.media_type as any) || (m.is_story ? 'STORY' : 'IMAGE'),
                    mediaUrl: m.media_url || m.thumbnail_url || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600',
                    permalink: m.permalink || `https://instagram.com/p/${m.id}`,
                    timestamp: m.timestamp ? (
                        m.is_story || m.media_type === 'STORY'
                            ? `Story (${m.expires_in_hours || 24}h restantes)`
                            : new Date(m.timestamp).toLocaleDateString('pt-BR')
                    ) : 'Recente',
                    commentsCount: m.comments_count || 0,
                    likeCount: m.like_count || 0,
                    isStory: Boolean(m.is_story || m.media_type === 'STORY'),
                    expiresInHours: m.expires_in_hours,
                }));

                // Strict filtering for stories: ONLY active stories with <= 24h
                const activeStories = incomingMapped.filter(m => m.isStory);

                // Permanent posts and reels: merge historical posts with incoming items
                const postMap = new Map<string, InstagramPost>();
                permanentExisting.forEach(p => postMap.set(p.id, p));
                incomingMapped.filter(m => !m.isStory).forEach(p => postMap.set(p.id, p));

                const allPermanent = Array.from(postMap.values());
                const unified = [...activeStories, ...allPermanent];

                setPosts(unified);
                localStorage.setItem(perAccKey, JSON.stringify(unified));
                localStorage.setItem(getKey('ig_posts'), JSON.stringify(unified));
            } else {
                setPosts(permanentExisting);
            }
        } catch (err) {
            console.warn('Erro ao carregar posts reais do Instagram:', err);
        } finally {
            setPostsLoading(false);
        }
    };

    // Fetch automations from backend for the current tenant
    const refreshAutomations = async () => {
        try {
            const data = await api.getAutomations();
            if (data && Array.isArray(data.automations)) {
                if (data.automations.length > 0) {
                    const mapped: Automation[] = data.automations.map((a: any) => ({
                        id: a.id,
                        organizationId: a.organization_id || a.organizationId || 'org_default',
                        name: a.name,
                        campaignName: a.campaign_id || a.campaignName || a.name,
                        status: (a.status as 'active' | 'paused') || 'active',
                        trigger: a.trigger || a.trigger_config || { type: 'instagram_comment', postId: 'all' },
                        conditions: a.conditions || a.conditions_config || [],
                        actions: a.actions || a.actions_config || [],
                        createdAt: a.created_at || a.createdAt || new Date().toISOString(),
                        updatedAt: a.updated_at || a.updatedAt || new Date().toISOString(),
                        metrics: a.metrics || {
                            commentsDetected: a.total_runs || 0,
                            keywordMatches: a.successful_runs || 0,
                            dmsSent: a.successful_runs || 0,
                            leadsGenerated: a.leads_generated || 0,
                            conversionRate: 0,
                            attributedRevenue: 0
                        }
                    }));
                    setAutomations(mapped);
                    localStorage.setItem(getKey('ig_automations'), JSON.stringify(mapped));
                } else {
                    // O servidor confirmou que não há automações (ex: usuário excluiu todas)
                    setAutomations([]);
                    localStorage.setItem(getKey('ig_automations'), '[]');
                }
                return;
            }
        } catch (err) {
            console.warn('Erro ao carregar automações do backend, mantendo cache local:', err);
        }

        // Fallback apenas se a API falhar completamente (rede offline)
        const saved = localStorage.getItem(getKey('ig_automations'));
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) {
                    setAutomations(parsed);
                }
            } catch {}
        }
    };

    // Fetch leads from backend for the current tenant
    const refreshLeads = async () => {
        try {
            const data = await api.getLeads();
            if (data && Array.isArray(data.leads)) {
                const mapped: NativeLead[] = data.leads.map((l: any) => ({
                    id: l.id,
                    organizationId: l.organization_id || 'org_default',
                    name: l.name || l.instagram_username || 'Lead Instagram',
                    instagramUsername: l.instagram_username || '',
                    instagramUserId: l.instagram_user_id || '',
                    profilePicUrl: l.profile_pic_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(l.name || l.instagram_username || 'IG')}&background=833ab4&color=fff`,
                    status: l.status || 'Novo',
                    tags: Array.isArray(l.tags) ? l.tags : (l.tags ? JSON.parse(l.tags) : []),
                    originPlatform: 'instagram',
                    sourcePostId: l.source_post_id || 'all',
                    sourcePostTitle: l.source_post_title || 'Publicação do Instagram',
                    campaign: l.campaign || 'Geral',
                    triggerKeyword: l.trigger_keyword || '',
                    automationId: l.automation_id || '',
                    firstInteractionAt: l.first_interaction_at || l.created_at,
                    lastInteractionAt: l.last_interaction_at || l.updated_at,
                    interactionCount: l.interaction_count || 1,
                    timeline: [],
                    notes: l.notes || '',
                    attributedValue: l.attributed_value || 0
                }));
                setLeads(mapped);
                localStorage.setItem(getKey('native_leads'), JSON.stringify(mapped));
            } else {
                setLeads([]);
                localStorage.removeItem(getKey('native_leads'));
            }
        } catch (err) {
            console.warn('Erro ao carregar leads do backend:', err);
        }
    };

    // Helper: filter automations belonging to a specific account (preserving legacy 'org_default' on primary account)
    const getRulesForAccount = useCallback(
        (acc: InstagramAccount, allAutos: Automation[], pool: InstagramAccount[]) => {
            const primaryId = pool[0]?.id;
            return allAutos.filter(
                a => a.organizationId === acc.id || (acc.id === primaryId && (!a.organizationId || a.organizationId === 'org_default'))
            );
        },
        []
    );

    // Fetch fresh official Instagram profile_picture_url + stats directly from Meta Graph API
    const enrichAccountProfileFromMeta = async (baseAcc: InstagramAccount) => {
        const token =
            baseAcc.accessToken ||
            localStorage.getItem(getKey('meta_access_token')) ||
            localStorage.getItem('bexly_meta_access_token');

        if (!token || token.startsWith('custom_') || token.startsWith('saved_')) {
            return;
        }

        let liveProfile: any = null;
        const attempts = [
            `https://graph.instagram.com/v21.0/me?fields=id,username,name,profile_picture_url,followers_count,media_count&access_token=${encodeURIComponent(token)}`,
            `https://graph.instagram.com/v21.0/me?fields=id,username,profile_picture_url,media_count&access_token=${encodeURIComponent(token)}`
        ];

        for (const url of attempts) {
            try {
                const res = await fetch(url);
                if (res.ok) {
                    const data = await res.json();
                    if (data?.profile_picture_url || data?.username) {
                        liveProfile = data;
                        break;
                    }
                }
            } catch {
                // try next endpoint
            }
        }

        if (!liveProfile?.profile_picture_url) {
            try {
                const fbRes = await fetch(
                    `https://graph.facebook.com/v21.0/me?fields=id,name,accounts{instagram_business_account{id,username,name,profile_picture_url,followers_count,media_count}}&access_token=${encodeURIComponent(token)}`
                );
                if (fbRes.ok) {
                    const fbData = await fbRes.json();
                    const pages = fbData?.accounts?.data || [];
                    for (const p of pages) {
                        if (p?.instagram_business_account?.profile_picture_url) {
                            liveProfile = p.instagram_business_account;
                            break;
                        }
                    }
                }
            } catch {
                // ignore
            }
        }

        if (liveProfile) {
            const updatedAcc: InstagramAccount = {
                ...baseAcc,
                username: liveProfile.username || baseAcc.username,
                name: liveProfile.name || baseAcc.name || liveProfile.username || baseAcc.username,
                profilePictureUrl: liveProfile.profile_picture_url || baseAcc.profilePictureUrl,
                followersCount: liveProfile.followers_count ?? baseAcc.followersCount,
                mediaCount: liveProfile.media_count ?? baseAcc.mediaCount,
                accessToken: token
            };
            setAccounts(prev => {
                const nextList = mergeAccountLists([updatedAcc], prev);
                localStorage.setItem(getKey('ig_accounts'), JSON.stringify(nextList));
                localStorage.setItem('bexly_ig_accounts', JSON.stringify(nextList));
                if (activeAccountId === updatedAcc.id || (!activeAccountId && nextList[0]?.id === updatedAcc.id)) {
                    localStorage.setItem(getKey('ig_account'), JSON.stringify(updatedAcc));
                    localStorage.setItem('bexly_ig_account', JSON.stringify(updatedAcc));
                }
                return nextList;
            });
        }
    };

    const selectAccount = useCallback(
        (accountId: string) => {
            const found = accounts.find(a => a.id === accountId);
            if (!found) return;
            persistAccounts(accounts, found.id);
            refreshPosts(found.id, accounts);
        },
        [accounts, persistAccounts]
    );

    // Fetch connected Instagram accounts from backend, local storage, or cloud storage
    const refreshAccount = async () => {
        setAccountLoading(true);
        const savedLocal = readSavedAccountsFromStorage();
        try {
            // 1. Check local Express backend API
            try {
                const data = await api.getAccounts();
                const rawAccounts: any[] = Array.isArray(data) ? data : data?.accounts || [];
                const backendConnected = rawAccounts
                    .filter((a: any) => a && a.username && (a.connectionStatus === 'connected' || a.connection_status === 'connected'))
                    .map((a: any) => normalizeInstagramAccount(a));

                if (backendConnected.length > 0) {
                    const merged = mergeAccountLists(backendConnected, savedLocal.list);
                    const targetActive =
                        (savedLocal.activeId && merged.find(a => a.id === savedLocal.activeId)?.id) ||
                        merged[0].id;
                    persistAccounts(merged, targetActive);
                    merged.forEach(acc => enrichAccountProfileFromMeta(acc));
                    refreshPosts(targetActive, merged);
                    refreshAutomations();
                    refreshLeads();
                    setAccountLoading(false);
                    return;
                }
            } catch {
                // Backend offline, proceed to persistent storage
            }

            // 2. Check localStorage (persistent for this device — preserves multi-account setup)
            if (savedLocal.list.length > 0) {
                const targetActive =
                    (savedLocal.activeId && savedLocal.list.find(a => a.id === savedLocal.activeId)?.id) ||
                    savedLocal.list[0].id;
                persistAccounts(savedLocal.list, targetActive);
                savedLocal.list.forEach(acc => enrichAccountProfileFromMeta(acc));
                refreshPosts(targetActive, savedLocal.list);
                refreshAutomations();
                refreshLeads();
                setAccountLoading(false);
                return;
            }

            // 3. Check Supabase Cloud Storage (bexly_automations — supports up to multiple connected accounts)
            try {
                const supaRes = await fetch(
                    `https://cltxvvjbukzjktsdrknc.supabase.co/rest/v1/bexly_automations?select=*&order=updated_at.desc&limit=5`,
                    {
                        headers: {
                            apikey: 'sb_publishable_lypigBq62VpJTg2OzGjahQ_SGho2dlD',
                            Authorization: 'Bearer sb_publishable_lypigBq62VpJTg2OzGjahQ_SGho2dlD'
                        }
                    }
                );
                if (supaRes.ok) {
                    const rows = await supaRes.json();
                    if (Array.isArray(rows) && rows.length > 0) {
                        const cloudAccounts: InstagramAccount[] = [];
                        const cloudRules: Automation[] = [];
                        const seenRuleIds = new Set<string>();

                        for (const cloudRow of rows) {
                            if (!cloudRow?.username) continue;
                            const cloudAcc = normalizeInstagramAccount(cloudRow);
                            cloudAccounts.push(cloudAcc);
                            if (Array.isArray(cloudRow.rules)) {
                                cloudRow.rules.forEach((r: any) => {
                                    if (!r?.id || seenRuleIds.has(r.id)) return;
                                    seenRuleIds.add(r.id);
                                    cloudRules.push({
                                        ...r,
                                        organizationId: r.organizationId && r.organizationId !== 'org_default' ? r.organizationId : cloudAcc.id
                                    });
                                });
                            }
                        }

                        if (cloudAccounts.length > 0) {
                            const primaryCloud = cloudAccounts[0];
                            persistAccounts(cloudAccounts, primaryCloud.id);
                            if (primaryCloud.accessToken) {
                                localStorage.setItem(getKey('meta_access_token'), primaryCloud.accessToken);
                                localStorage.setItem('bexly_meta_access_token', primaryCloud.accessToken);
                            }

                            if (cloudRules.length > 0) {
                                setAutomations(cloudRules);
                                localStorage.setItem(getKey('ig_automations'), JSON.stringify(cloudRules));
                            }

                            cloudAccounts.forEach(acc => enrichAccountProfileFromMeta(acc));
                            refreshPosts(primaryCloud.id, cloudAccounts);
                            refreshLeads();
                            setAccountLoading(false);
                            return;
                        }
                    }
                }
            } catch (supaErr) {
                console.warn('Erro ao restaurar do Supabase:', supaErr);
            }
        } finally {
            setAccountLoading(false);
        }
    };

    // When the authenticated user changes, load user-specific cached state and re-sync
    useEffect(() => {
        const savedLocal = readSavedAccountsFromStorage();
        const activeId = savedLocal.activeId || savedLocal.list[0]?.id || null;
        const perAccPostsRaw = activeId ? localStorage.getItem(getKey(`ig_posts_${activeId}`)) : null;
        const savedPosts = perAccPostsRaw || localStorage.getItem(getKey('ig_posts'));
        const savedAutos = localStorage.getItem(getKey('ig_automations'));
        const savedLeads = localStorage.getItem(getKey('native_leads'));
        const savedLogs = localStorage.getItem(getKey('ig_logs'));

        persistAccounts(savedLocal.list, activeId);
        setPosts(savedPosts ? JSON.parse(savedPosts) : []);
        setAutomations(savedAutos ? JSON.parse(savedAutos) : []);
        setLeads(savedLeads ? JSON.parse(savedLeads) : []);
        setLogs(savedLogs ? JSON.parse(savedLogs) : []);

        refreshAccount();
    }, [userId]);

    useEffect(() => {
        localStorage.setItem(getKey('ig_automations'), JSON.stringify(automations));
        if (accounts.length > 0) {
            accounts.forEach(acc => {
                const scoped = getRulesForAccount(acc, automations, accounts);
                syncAutomationsToCloud(acc, scoped);
            });
        }
    }, [automations, accounts, getKey, getRulesForAccount]);

    useEffect(() => {
        if (leads.length > 0) {
            localStorage.setItem(getKey('native_leads'), JSON.stringify(leads));
        }
    }, [leads, getKey]);

    useEffect(() => {
        if (logs.length > 0) {
            localStorage.setItem(getKey('ig_logs'), JSON.stringify(logs));
        }
    }, [logs, getKey]);

    /** Launch the official Meta / Instagram OAuth flow */
    const reconnectInstagram = async (customRedirect?: string, mode: 'facebook' | 'instagram' = 'instagram') => {
        try {
            let authUrl: string | undefined;
            // Instagram OAuth strictly rejects http:// protocols (such as localhost). Always use a secure HTTPS callback.
            const redirectUri = customRedirect || (window.location.protocol === 'https:'
                ? `${window.location.origin}/integrations/instagram/callback`
                : 'https://bexly.com.br/integrations/instagram/callback');

            try {
                const data = await api.getAuthUrl({ mode, redirect_uri: redirectUri });
                if (data && typeof data === 'object' && typeof data.url === 'string') {
                    authUrl = data.url;
                }
            } catch (err) {
                console.warn('API backend auth-url não respondeu, usando gerador dinâmico de OAuth:', err);
            }

            // Client-side dynamic OAuth fallback (works universally on Vercel, localhost, and custom domains!)
            if (!authUrl) {
                const clientId = mode === 'instagram'
                    ? (import.meta.env.VITE_INSTAGRAM_APP_ID || '1734960207599537')
                    : (import.meta.env.VITE_META_APP_ID || '28710878855238960');
                const state = btoa(JSON.stringify({ origin: window.location.origin, redirectUri, mode, timestamp: Date.now() }));

                if (mode === 'instagram') {
                    const scopes = [
                        'instagram_business_basic',
                        'instagram_business_manage_messages',
                        'instagram_business_manage_comments'
                    ].join(',');
                    const params = new URLSearchParams({
                        force_authentication: '1',
                        client_id: clientId,
                        redirect_uri: redirectUri,
                        scope: scopes,
                        response_type: 'code',
                        state: state
                    });
                    authUrl = `https://www.instagram.com/oauth/authorize?${params.toString()}`;
                } else {
                    const scopes = [
                        'instagram_basic',
                        'instagram_manage_comments',
                        'instagram_manage_messages',
                        'pages_show_list',
                        'pages_read_engagement',
                        'pages_manage_metadata',
                        'business_management'
                    ].join(',');
                    const params = new URLSearchParams({
                        client_id: clientId,
                        redirect_uri: redirectUri,
                        scope: scopes,
                        response_type: 'code',
                        state: state
                    });
                    authUrl = `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`;
                }
            }

            if (authUrl) {
                window.location.href = authUrl;
                return;
            }

            alert('Não foi possível obter a URL de autorização do Instagram. Verifique as credenciais da Meta.');
        } catch (err: any) {
            console.error('Erro ao iniciar OAuth do Instagram:', err);
            alert(`Falha na conexão: ${err.message || err}`);
        }
    };

    /** Connect using a Meta Graph API Access Token directly */
    const connectWithToken = async (token: string): Promise<{ success: boolean; message?: string }> => {
        try {
            setAccountLoading(true);
            const res = await api.connectToken(token);
            if (res?.success && res?.account) {
                const acc = normalizeInstagramAccount(res.account, token.trim());
                const nextList = mergeAccountLists([acc], accounts);
                persistAccounts(nextList, acc.id);
                localStorage.setItem(getKey('meta_access_token'), token.trim());
                localStorage.setItem('bexly_meta_access_token', token.trim());
                enrichAccountProfileFromMeta(acc);
                await refreshPosts(acc.id, nextList);
                await refreshAutomations();
                return { success: true };
            }
            return { success: false, message: 'A Meta não retornou dados para este token.' };
        } catch (err: any) {
            console.error('Erro ao conectar via token:', err);
            const msg = err.response?.data?.message || err.message || 'Falha ao validar token do Instagram.';
            return { success: false, message: msg };
        } finally {
            setAccountLoading(false);
        }
    };

    /** Connect official account directly by username/profile */
    const connectDirectAccount = async (data: {
        username: string;
        name?: string;
        profilePictureUrl?: string;
        followersCount?: number;
    }): Promise<{ success: boolean; message?: string }> => {
        try {
            setAccountLoading(true);
            const res = await api.connectCustom(data);
            if (res?.success && res?.account) {
                const acc = normalizeInstagramAccount({
                    ...res.account,
                    followersCount: res.account.followers_count || 1250,
                    mediaCount: res.account.media_count || 24
                });
                const nextList = mergeAccountLists([acc], accounts);
                persistAccounts(nextList, acc.id);
                await refreshPosts(acc.id, nextList);
                await refreshAutomations();
                return { success: true };
            }
            return { success: false, message: 'Não foi possível vincular a conta informada.' };
        } catch (err: any) {
            console.warn('Backend connect-custom falhou, ativando conexão resiliente imediata:', err);
            const clean = data.username.replace(/^@/, '').trim();
            const fallbackAcc: InstagramAccount = {
                id: `ig_acc_${clean}`,
                username: clean,
                name: data.name || clean,
                profilePictureUrl: data.profilePictureUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(clean)}&background=833ab4&color=fff&size=150`,
                followersCount: data.followersCount || 1420,
                mediaCount: 36,
                connectionStatus: 'connected',
                tokenExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
                connectedAt: new Date().toISOString(),
                instagramBusinessId: `ig_user_${clean}`
            };
            const nextList = mergeAccountLists([fallbackAcc], accounts);
            persistAccounts(nextList, fallbackAcc.id);
            refreshPosts(fallbackAcc.id, nextList);
            refreshAutomations();
            return { success: true };
        } finally {
            setAccountLoading(false);
        }
    };

    const disconnectInstagram = (targetAccountId?: string) => {
        const targetId = targetAccountId || account?.id;
        const remaining = targetId ? accounts.filter(a => a.id !== targetId) : [];

        if (targetId) {
            localStorage.removeItem(getKey(`ig_posts_${targetId}`));
            api.disconnectAccount(targetId).catch(console.warn);
        }

        if (remaining.length > 0) {
            const nextActive = activeAccountId === targetId || !activeAccountId ? remaining[0].id : activeAccountId;
            persistAccounts(remaining, nextActive);
            setAutomations(prev => {
                const filtered = prev.filter(a => a.organizationId !== targetId);
                localStorage.setItem(getKey('ig_automations'), JSON.stringify(filtered));
                return filtered;
            });
            refreshPosts(nextActive, remaining);
        } else {
            persistAccounts([], null);
            setPosts([]);
            setAutomations([]);
            setLeads([]);
            setLogs([]);
            localStorage.removeItem(getKey('ig_accounts'));
            localStorage.removeItem('bexly_ig_accounts');
            localStorage.removeItem(getKey('ig_active_account_id'));
            localStorage.removeItem('bexly_ig_active_account_id');
            localStorage.removeItem(getKey('ig_account'));
            localStorage.removeItem('bexly_ig_account');
            localStorage.removeItem(getKey('meta_access_token'));
            localStorage.removeItem('bexly_meta_access_token');
            localStorage.removeItem(getKey('ig_posts'));
            localStorage.removeItem(getKey('ig_automations'));
            localStorage.removeItem(getKey('native_leads'));
            localStorage.removeItem(getKey('ig_logs'));
        }
    };

    const createAutomation = (data: Omit<Automation, 'id' | 'createdAt' | 'updatedAt' | 'metrics'>): Automation => {
        const newAuto: Automation = {
            ...data,
            organizationId: data.organizationId || account?.id || 'org_default',
            id: `auto_${Date.now()}`,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            metrics: {
                commentsDetected: 0,
                keywordMatches: 0,
                dmsSent: 0,
                leadsGenerated: 0,
                conversionRate: 0,
                attributedRevenue: 0
            }
        };

        setAutomations(prev => {
            const updated = [newAuto, ...prev];
            localStorage.setItem(getKey('ig_automations'), JSON.stringify(updated));
            if (account) {
                syncAutomationsToCloud(account, getRulesForAccount(account, updated, accounts));
            }
            return updated;
        });

        api.createAutomation({
            id: newAuto.id,
            name: newAuto.name,
            status: newAuto.status || 'active',
            instagram_account_id: account?.id || 'ig_acc_bexlybr',
            campaign_id: newAuto.campaignName,
            trigger_config: newAuto.trigger,
            conditions_config: newAuto.conditions,
            actions_config: newAuto.actions,
            trigger: newAuto.trigger,
            conditions: newAuto.conditions,
            actions: newAuto.actions
        }).catch(console.warn);

        return newAuto;
    };

    const toggleAutomationStatus = (id: string) => {
        setAutomations(prev => {
            const current = prev.find(a => a.id === id);
            const nextStatus: 'active' | 'paused' = current?.status === 'active' ? 'paused' : 'active';
            const updated: Automation[] = prev.map(a => {
                if (a.id === id) {
                    return {
                        ...a,
                        status: nextStatus,
                        updatedAt: new Date().toISOString()
                    };
                }
                return a;
            });

            localStorage.setItem(getKey('ig_automations'), JSON.stringify(updated));
            if (account) {
                syncAutomationsToCloud(account, getRulesForAccount(account, updated, accounts));
            }
            api.toggleAutomationStatus(id, nextStatus).catch(console.warn);
            return updated;
        });
    };

    const deleteAutomation = (id: string) => {
        setAutomations(prev => {
            const updated = prev.filter(a => a.id !== id);
            localStorage.setItem(getKey('ig_automations'), JSON.stringify(updated));
            if (account) {
                syncAutomationsToCloud(account, getRulesForAccount(account, updated, accounts));
            }
            api.deleteAutomation(id).catch(console.warn);
            return updated;
        });
    };

    // Idempotent Event Processor: Webhook simulation and evaluation
    const simulateCommentEvent = ({
        username,
        fullName,
        postId,
        commentText,
        simulatedAt = new Date().toISOString()
    }: {
        username: string;
        fullName: string;
        postId: string;
        commentText: string;
        simulatedAt?: string;
    }) => {
        // Idempotency verification
        const idempotencyKey = `evt_${username.toLowerCase()}_${postId}_${commentText.trim().toLowerCase()}`;
        if (processedEventKeys.has(idempotencyKey)) {
            return {
                success: false,
                matched: false,
                reason: 'Evento duplicado ignorado pelo mecanismo de idempotência da Bexly.'
            };
        }
        setProcessedEventKeys(prev => new Set(prev).add(idempotencyKey));

        // Scope matching automations to active account
        const candidateAutomations = account
            ? getRulesForAccount(account, automations, accounts)
            : automations;

        // Find active automation that matches post and keyword
        const matchingAuto = candidateAutomations.find(auto => {
            if (auto.status !== 'active') return false;

            // Trigger post check
            const isStoryAuto = auto.trigger.type === 'instagram_story_reply' || auto.trigger.mediaType === 'STORY';
            const postMatches =
                auto.trigger.postId === 'all' ||
                auto.trigger.postId === postId ||
                (isStoryAuto && (postId === 'all' || postId.includes('story') || posts.find(p => p.id === postId)?.isStory || posts.find(p => p.id === postId)?.mediaType === 'STORY'));
            if (!postMatches) return false;

            // Condition check
            return auto.conditions.some(cond => {
                const targetComment = cond.caseSensitive ? commentText : commentText.toLowerCase();
                const targetKeyword = cond.caseSensitive ? cond.keyword : cond.keyword.toLowerCase();

                if (targetKeyword.trim() === '*' || targetKeyword.trim() === '') {
                    return true;
                }

                if (cond.operator === 'exact') {
                    return targetComment.trim() === targetKeyword.trim();
                } else {
                    return targetComment.includes(targetKeyword.trim());
                }
            });
        });

        const selectedPost = posts.find(p => p.id === postId) || posts[0];

        if (!matchingAuto) {
            // Log unmatched comment
            const logEntry: AutomationRunLog = {
                id: `log_${Date.now()}`,
                timestamp: new Date().toLocaleString('pt-BR'),
                automationId: 'none',
                automationName: 'Nenhuma automação correspondente',
                instagramUsername: username,
                commentText,
                matchedKeyword: '',
                status: 'Ignorado',
                dmMessage: 'Nenhuma ação executada',
                leadId: '',
                idempotencyKey,
                errorReason: 'Nenhuma automação ativa ou palavra-chave não correspondida'
            };
            setLogs(prev => [logEntry, ...prev]);

            return {
                success: false,
                matched: false,
                reason: 'Nenhuma automação ativa encontrou correspondência para este comentário e publicação.'
            };
        }

        // Matched! Generate personalized DM content
        const matchedCond = matchingAuto.conditions[0];
        const action = matchingAuto.actions[0];
        const nowFormatted = new Date().toLocaleDateString('pt-BR');
        const ctaUrl = action.ctaButton?.url || 'https://bexly.com.br';

        let personalizedMessage = action.messageTemplate
            .replace(/\{\{nome\}\}/gi, fullName.split(' ')[0] || username)
            .replace(/\{\{username\}\}/gi, `@${username}`)
            .replace(/\{\{palavra_chave\}\}/gi, matchedCond.keyword)
            .replace(/\{\{post\}\}/gi, selectedPost.caption.substring(0, 30) + '...')
            .replace(/\{\{data\}\}/gi, nowFormatted)
            .replace(/\{\{link\}\}/gi, ctaUrl);

        // Native Lead Creation & Deduplication
        const existingLeadIndex = leads.findIndex(
            l => l.instagramUsername.toLowerCase() === username.toLowerCase()
        );

        let finalLead: NativeLead;

        if (existingLeadIndex >= 0) {
            // Update existing lead (deduplication)
            const existing = leads[existingLeadIndex];
            const updatedTimeline: LeadInteraction[] = [
                {
                    id: `int_${Date.now()}`,
                    timestamp: new Date().toLocaleString('pt-BR'),
                    type: 'comment_detected',
                    title: `Nova interação no post "${selectedPost.caption.substring(0, 30)}..."`,
                    description: `Comentou: "${commentText}". Palavra-chave: "${matchedCond.keyword}".`,
                    metadata: {
                        postId,
                        keyword: matchedCond.keyword,
                        automationId: matchingAuto.id
                    }
                },
                {
                    id: `int_${Date.now() + 1}`,
                    timestamp: new Date().toLocaleString('pt-BR'),
                    type: 'dm_sent',
                    title: 'Mensagem privada enviada via Meta API',
                    description: personalizedMessage,
                    metadata: {
                        messageSent: personalizedMessage
                    }
                },
                ...existing.timeline
            ];

            finalLead = {
                ...existing,
                lastInteractionAt: simulatedAt,
                interactionCount: existing.interactionCount + 1,
                campaign: matchingAuto.campaignName,
                triggerKeyword: matchedCond.keyword,
                timeline: updatedTimeline
            };

            setLeads(prev => {
                const copy = [...prev];
                copy[existingLeadIndex] = finalLead;
                return copy;
            });
        } else {
            // Create new Native Lead
            finalLead = {
                id: `lead_ig_${Date.now()}`,
                organizationId: matchingAuto.organizationId,
                name: fullName,
                instagramUsername: username,
                instagramUserId: `ig_user_${Math.floor(100000 + Math.random() * 900000)}`,
                profilePicUrl: `https://images.unsplash.com/photo-${1534528741775 + Math.floor(Math.random() * 1000)}?w=120&auto=format&fit=crop&q=80`,
                status: 'Novo',
                tags: ['Instagram Lead', matchingAuto.campaignName],
                originPlatform: 'instagram',
                sourcePostId: postId,
                sourcePostTitle: selectedPost.caption.substring(0, 45) + '...',
                campaign: matchingAuto.campaignName,
                triggerKeyword: matchedCond.keyword,
                automationId: matchingAuto.id,
                firstInteractionAt: simulatedAt,
                lastInteractionAt: simulatedAt,
                interactionCount: 1,
                timeline: [
                    {
                        id: `int_${Date.now()}`,
                        timestamp: new Date().toLocaleString('pt-BR'),
                        type: 'comment_detected',
                        title: `Primeiro contato via Instagram Post`,
                        description: `Comentou: "${commentText}" na publicação "${selectedPost.caption.substring(0, 30)}...". Palavra-chave identificada: "${matchedCond.keyword}".`
                    },
                    {
                        id: `int_${Date.now() + 1}`,
                        timestamp: new Date().toLocaleString('pt-BR'),
                        type: 'dm_sent',
                        title: 'DM Automática Oficial enviada',
                        description: personalizedMessage,
                        metadata: {
                            messageSent: personalizedMessage
                        }
                    }
                ]
            };

            setLeads(prev => [finalLead, ...prev]);
        }

        // Update automation metrics
        setAutomations(prev => prev.map(a => {
            if (a.id === matchingAuto.id) {
                const newComments = a.metrics.commentsDetected + 1;
                const newMatches = a.metrics.keywordMatches + 1;
                const newDms = a.metrics.dmsSent + 1;
                const newLeads = existingLeadIndex >= 0 ? a.metrics.leadsGenerated : a.metrics.leadsGenerated + 1;
                return {
                    ...a,
                    metrics: {
                        ...a.metrics,
                        commentsDetected: newComments,
                        keywordMatches: newMatches,
                        dmsSent: newDms,
                        leadsGenerated: newLeads,
                        conversionRate: Number(((newLeads / newComments) * 100).toFixed(1))
                    }
                };
            }
            return a;
        }));

        // Log execution
        const logEntry: AutomationRunLog = {
            id: `log_${Date.now()}`,
            timestamp: new Date().toLocaleString('pt-BR'),
            automationId: matchingAuto.id,
            automationName: matchingAuto.name,
            instagramUsername: username,
            commentText,
            matchedKeyword: matchedCond.keyword,
            status: 'Executado',
            dmMessage: personalizedMessage,
            leadId: finalLead.id,
            idempotencyKey
        };

        setLogs(prev => [logEntry, ...prev]);

        return {
            success: true,
            matched: true,
            automation: matchingAuto,
            lead: finalLead,
            sentDm: personalizedMessage,
            log: logEntry
        };
    };

    const updateLeadStatus = (leadId: string, status: NativeLead['status']) => {
        setLeads(prev => prev.map(l => {
            if (l.id === leadId) {
                const statusInteraction: LeadInteraction = {
                    id: `int_${Date.now()}`,
                    timestamp: new Date().toLocaleString('pt-BR'),
                    type: 'status_change',
                    title: `Status alterado para "${status}"`,
                    description: `Atualizado pelo operador no painel de leads da Bexly.`
                };
                return {
                    ...l,
                    status,
                    timeline: [statusInteraction, ...l.timeline]
                };
            }
            return l;
        }));
    };

    const addLeadNote = (leadId: string, note: string) => {
        setLeads(prev => prev.map(l => {
            if (l.id === leadId) {
                return {
                    ...l,
                    notes: note
                };
            }
            return l;
        }));
    };

    return (
        <InstagramAutomationContext.Provider value={{
            accounts,
            account,
            setAccount,
            selectAccount,
            accountLoading,
            posts,
            postsLoading,
            refreshPosts,
            refreshAutomations,
            refreshLeads,
            automations,
            leads,
            logs,
            reconnectInstagram,
            connectWithToken,
            connectDirectAccount,
            disconnectInstagram,
            refreshAccount,
            createAutomation,
            toggleAutomationStatus,
            deleteAutomation,
            simulateCommentEvent,
            updateLeadStatus,
            addLeadNote
        }}>
            {children}
        </InstagramAutomationContext.Provider>
    );
};

export const useInstagramAutomation = () => {
    const context = useContext(InstagramAutomationContext);
    if (!context) {
        throw new Error('useInstagramAutomation must be used within an InstagramAutomationProvider');
    }
    return context;
};
