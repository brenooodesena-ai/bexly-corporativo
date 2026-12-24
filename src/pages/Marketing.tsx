import { useState, useEffect } from 'react';
import { motion, LayoutGroup } from 'framer-motion';
import {
    Instagram, Zap, MessageSquare, Send, Users, Plus,
    Search, CheckCircle2, ExternalLink, RefreshCw, Trash2,
    Play, Pause, ShieldCheck, Activity, CornerDownRight,
    Loader2, Lock, X, UserPlus
} from 'lucide-react';
import { useInstagramAutomation } from '../context/InstagramAutomationContext';
import { useAuth } from '../context/AuthContext';
import { AutomationFlowBuilder, type AutomationBuilderPayload } from '../components/AutomationFlowBuilder';
import { useSearchParams } from 'react-router-dom';

type TabType = 'regras' | 'posts' | 'historico' | 'meta';

export default function Marketing() {
    const { planConfig } = useAuth();
    const {
        accounts,
        account,
        selectAccount,
        accountLoading,
        refreshAccount,
        posts,
        postsLoading,
        refreshPosts,
        automations,
        logs,
        reconnectInstagram,
        connectDirectAccount,
        disconnectInstagram,
        createAutomation,
        toggleAutomationStatus,
        deleteAutomation
    } = useInstagramAutomation();

    const [searchParams] = useSearchParams();

    // Refresh account after OAuth callback redirect
    useEffect(() => {
        if (searchParams.get('connected') === 'true') {
            refreshAccount();
        }
    }, [searchParams]);

    const [activeTab, setActiveTab] = useState<TabType>('regras');
    const [hoveredTab, setHoveredTab] = useState<TabType | null>(null);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showAddAccountModal, setShowAddAccountModal] = useState(false);
    const [addUsernameInput, setAddUsernameInput] = useState('');
    const [isAddingSecondAccount, setIsAddingSecondAccount] = useState(false);
    const [addAccountError, setAddAccountError] = useState('');
    const [planLimitNotice, setPlanLimitNotice] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');

    const primaryAccountId = accounts[0]?.id;
    const accountAutomations = account
        ? automations.filter(
            a => a.organizationId === account.id || (account.id === primaryAccountId && (!a.organizationId || a.organizationId === 'org_default'))
        )
        : automations;

    const canAddMoreAccounts = accounts.length < planConfig.maxAccounts;

    const handleOpenAddAccountModal = () => {
        if (!canAddMoreAccounts) {
            setPlanLimitNotice(
                `Seu plano atual (${planConfig.label}) permite até ${planConfig.maxAccounts} ${planConfig.maxAccounts === 1 ? 'conta conectada' : 'contas conectadas'}.`
            );
            return;
        }
        setAddAccountError('');
        setAddUsernameInput('');
        setShowAddAccountModal(true);
    };

    const handleAddSecondDirectAccount = async () => {
        const clean = addUsernameInput.replace(/^@/, '').trim();
        if (!clean) {
            setAddAccountError('Informe o @username da conta do Instagram.');
            return;
        }
        if (accounts.some(a => a.username.toLowerCase() === clean.toLowerCase())) {
            setAddAccountError(`A conta @${clean} já está conectada.`);
            return;
        }
        if (!canAddMoreAccounts) {
            setAddAccountError(`Limite de ${planConfig.maxAccounts} contas atingido no ${planConfig.label}.`);
            return;
        }
        setIsAddingSecondAccount(true);
        setAddAccountError('');
        const res = await connectDirectAccount({ username: clean });
        setIsAddingSecondAccount(false);
        if (res.success) {
            setShowAddAccountModal(false);
            setAddUsernameInput('');
        } else {
            setAddAccountError(res.message || 'Erro ao vincular nova conta.');
        }
    };

    const handleOpenCreateModal = (initialPostId?: string) => {
        if (
            !planConfig.unlimitedAutomations &&
            planConfig.maxAutomations !== null &&
            accountAutomations.length >= planConfig.maxAutomations
        ) {
            setPlanLimitNotice(
                `Seu plano atual (${planConfig.label}) permite até ${planConfig.maxAutomations} automações. Faça upgrade para o Plano Pro (1 conta • automações ilimitadas) ou Plano Black (2 contas • automações ilimitadas).`
            );
            return;
        }
        setPlanLimitNotice(null);
        setBuilderInitialPostId(initialPostId);
        setShowCreateModal(true);
    };

    // Direct Username Connection State
    const [showDirectInput, setShowDirectInput] = useState(false);
    const [directUsername, setDirectUsername] = useState('');
    const [isConnectingDirect, setIsConnectingDirect] = useState(false);
    const [directError, setDirectError] = useState('');

    const handleConnectDirect = async () => {
        if (!directUsername.trim()) return;
        setIsConnectingDirect(true);
        setDirectError('');
        const res = await connectDirectAccount({ username: directUsername.trim() });
        if (!res.success) {
            setDirectError(res.message || 'Erro ao vincular perfil.');
        }
        setIsConnectingDirect(false);
    };

    // Builder State
    const [postCategoryFilter, setPostCategoryFilter] = useState<'all' | 'feed' | 'reels' | 'stories'>('all');
    const [builderInitialPostId, setBuilderInitialPostId] = useState<string | undefined>(undefined);

    const handleSaveAutomation = (payload: AutomationBuilderPayload) => {
        if (!payload.name.trim() || !payload.message.trim()) return;
        const isAll = payload.postSelectionMode === 'all';
        const targetPostId = isAll ? 'all' : (payload.postId || (posts.length > 0 ? posts[0].id : 'all'));
        const selectedPost = posts.find(p => p.id === targetPostId);
        const isStory = selectedPost?.isStory || selectedPost?.mediaType === 'STORY';

        const conditionKeywords = payload.keywordMode === 'any'
            ? ['*']
            : payload.keywords.map(k => k.trim()).filter(Boolean);

        if (conditionKeywords.length === 0) return;

        createAutomation({
            organizationId: account?.id || 'org_default',
            name: payload.name.trim(),
            campaignName: payload.name.trim(),
            status: 'active',
            trigger: {
                type: isStory ? 'instagram_story_reply' : 'instagram_comment',
                postId: targetPostId,
                postTitle: isAll
                    ? 'Todas as publicações, reels e stories'
                    : (selectedPost ? `${selectedPost.mediaType === 'STORY' ? '⏳ Story' : selectedPost.mediaType === 'VIDEO' ? '🎬 Reel' : '📸 Feed'}: ${selectedPost.caption.substring(0, 50)}` : 'Publicação Selecionada'),
                mediaType: selectedPost?.mediaType,
            },
            conditions: conditionKeywords.map(kw => ({
                field: 'comment_text',
                operator: 'contains',
                keyword: kw === '*' ? '*' : kw.toUpperCase(),
                caseSensitive: false
            })),
            actions: [{
                type: 'send_instagram_dm',
                messageTemplate: payload.message,
                ctaButton: payload.ctaEnabled && payload.ctaUrl.trim() ? {
                    text: payload.ctaText || 'Acessar Link',
                    url: payload.ctaUrl.startsWith('http') ? payload.ctaUrl : `https://${payload.ctaUrl}`
                } : undefined,
                publicCommentReply: {
                    enabled: payload.publicReplyEnabled && !isStory,
                    replyTemplates: [payload.publicReply || 'Acabei de te enviar no direct! 🚀']
                }
            }]
        });

        setShowCreateModal(false);
        setBuilderInitialPostId(undefined);
        setActiveTab('regras');
    };

    // Filter automations scoped to the active account
    const filteredAutomations = accountAutomations.filter(a => {
        const matchesSearch =
            a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            a.campaignName.toLowerCase().includes(searchQuery.toLowerCase()) ||
            a.conditions.some(c => c.keyword.toLowerCase().includes(searchQuery.toLowerCase()));

        const matchesStatus =
            statusFilter === 'all' ||
            (statusFilter === 'active' && a.status === 'active') ||
            (statusFilter === 'paused' && a.status === 'paused');

        return matchesSearch && matchesStatus;
    });

    // ── LOADING STATE ──
    if (accountLoading) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '70vh', color: '#94a3b8' }}>
                <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                    <Loader2 size={36} style={{ animation: 'spin 1s linear infinite', color: '#3b82f6' }} />
                    <p style={{ margin: 0, fontSize: '0.9rem' }}>Verificando conexão com o Instagram...</p>
                </div>
            </div>
        );
    }

    // ── NO ACCOUNT: SHOW CONNECT SCREEN ──
    if (!account) {
        return (
            <div style={{ color: '#f8fafc', maxWidth: '1280px', margin: '0 auto', paddingBottom: '70px', display: 'flex', flexDirection: 'column', gap: '28px' }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
                    <div>
                        <h1
                            style={{
                                display: 'inline-block',
                                fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
                                fontSize: 'clamp(1.65rem, 2.3vw, 2rem)',
                                fontWeight: 500,
                                margin: 0,
                                letterSpacing: '-0.03em',
                                lineHeight: 1.15,
                                background: 'linear-gradient(90deg, #2563eb 0%, #4b7cf8 28%, #8eaefe 62%, #d5e2ff 86%, #ffffff 100%)',
                                WebkitBackgroundClip: 'text',
                                backgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                                color: 'transparent'
                            }}
                        >
                            Automações de Conversão
                        </h1>
                        <p
                            style={{
                                fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
                                color: 'rgba(226, 232, 240, 0.65)',
                                fontSize: '0.85rem',
                                margin: '5px 0 0 0'
                            }}
                        >
                            Responda comentários e envie Directs automáticos com a Meta API Oficial.
                        </p>
                    </div>
                </div>

                {/* Connection Panel */}
                <div style={{
                    position: 'relative',
                    borderRadius: '24px',
                    overflow: 'hidden',
                    background: 'linear-gradient(135deg, rgba(15,23,42,0.95) 0%, rgba(10,15,30,0.98) 100%)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    padding: '72px 40px',
                    textAlign: 'center',
                    backdropFilter: 'blur(20px)'
                }}>
                    {/* Background glow effects */}
                    <div style={{ position: 'absolute', top: '-80px', left: '-80px', width: '320px', height: '320px', background: 'radial-gradient(circle, rgba(168,85,247,0.18) 0%, transparent 70%)', borderRadius: '50%', pointerEvents: 'none' }} />
                    <div style={{ position: 'absolute', bottom: '-80px', right: '-80px', width: '320px', height: '320px', background: 'radial-gradient(circle, rgba(236,72,153,0.15) 0%, transparent 70%)', borderRadius: '50%', pointerEvents: 'none' }} />
                    <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', width: '600px', height: '300px', background: 'radial-gradient(ellipse, rgba(59,130,246,0.08) 0%, transparent 70%)', borderRadius: '50%', pointerEvents: 'none' }} />

                    <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '28px', maxWidth: '520px', margin: '0 auto' }}>
                        {/* Icon */}
                        <div style={{
                            width: '88px', height: '88px', borderRadius: '26px',
                            background: 'linear-gradient(135deg, #833ab4 0%, #fd1d1d 50%, #fcb045 100%)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            boxShadow: '0 20px 60px rgba(168,85,247,0.4), 0 0 0 1px rgba(168,85,247,0.3)'
                        }}>
                            <Instagram size={42} color="#ffffff" />
                        </div>

                        {/* Title */}
                        <div>
                            <h2 style={{ fontSize: '1.6rem', fontWeight: 700, color: '#ffffff', margin: '0 0 10px', letterSpacing: '-0.02em' }}>
                                Conecte sua conta do Instagram
                            </h2>
                            <p style={{ color: '#94a3b8', fontSize: '0.92rem', lineHeight: '1.6', margin: 0 }}>
                                Vincule seu perfil profissional do Instagram para ativar as automações de comentários, envio automático de Directs e captura de leads no CRM da Bexly.
                            </p>
                        </div>

                        {/* Features list */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', textAlign: 'left' }}>
                            {[
                                { icon: <MessageSquare size={15} />, text: 'Resposta automática a comentários com palavras-chave' },
                                { icon: <Send size={15} />, text: 'Envio de DMs personalizadas instantaneamente' },
                                { icon: <Users size={15} />, text: 'Captura e qualificação automática de leads no CRM' },
                                { icon: <ShieldCheck size={15} />, text: 'Integração oficial via Meta Graph API — 100% segura' }
                            ].map((item, i) => (
                                <div key={i} style={{
                                    display: 'flex', alignItems: 'center', gap: '12px',
                                    padding: '12px 16px', borderRadius: '12px',
                                    backgroundColor: 'rgba(255,255,255,0.04)',
                                    border: '1px solid rgba(255,255,255,0.07)'
                                }}>
                                    <span style={{ color: '#a78bfa', flexShrink: 0 }}>{item.icon}</span>
                                    <span style={{ color: '#cbd5e1', fontSize: '0.84rem' }}>{item.text}</span>
                                </div>
                            ))}
                        </div>

                        {/* CTA Buttons */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', maxWidth: '420px', alignItems: 'center' }}>
                            <button
                                onClick={() => reconnectInstagram(undefined, 'instagram')}
                                style={{
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                                    padding: '14px 28px', borderRadius: '14px', border: 'none', cursor: 'pointer',
                                    background: 'linear-gradient(135deg, #833ab4 0%, #fd1d1d 50%, #fcb045 100%)',
                                    color: '#ffffff', fontWeight: 700, fontSize: '0.95rem',
                                    boxShadow: '0 8px 32px rgba(168,85,247,0.45)',
                                    transition: 'all 0.2s', width: '100%'
                                }}
                                title="Login direto com credenciais oficiais do Instagram"
                            >
                                <Instagram size={19} />
                                Conectar com Instagram (Login Oficial)
                            </button>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', margin: '4px 0' }}>
                                <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(255, 255, 255, 0.08)' }} />
                                <span style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>ou conexão direta sem burocracia</span>
                                <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(255, 255, 255, 0.08)' }} />
                            </div>

                            {/* Direct connection buttons */}
                            <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                                {!showDirectInput && (
                                    <button
                                        onClick={() => {
                                            setShowDirectInput(true);
                                        }}
                                        style={{
                                            flex: 1,
                                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                                            padding: '11px 16px', borderRadius: '12px',
                                            backgroundColor: 'rgba(168, 85, 247, 0.12)',
                                            border: '1px solid rgba(168, 85, 247, 0.35)',
                                            color: '#e9d5ff', fontSize: '0.82rem', fontWeight: 600,
                                            cursor: 'pointer', transition: 'all 0.15s'
                                        }}
                                    >
                                        <Users size={14} color="#c084fc" />
                                        Vincular @username agora (Instantâneo)
                                    </button>
                                )}
                            </div>

                            {/* Direct Username input form */}
                            {showDirectInput && (
                                <div style={{
                                    width: '100%',
                                    backgroundColor: 'rgba(15, 23, 42, 0.8)',
                                    border: '1px solid rgba(168, 85, 247, 0.3)',
                                    borderRadius: '14px',
                                    padding: '16px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '10px',
                                    textAlign: 'left'
                                }}>
                                    <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#94a3b8' }}>
                                        Informe o @usuario profissional do Instagram:
                                    </label>
                                    <input
                                        type="text"
                                        value={directUsername}
                                        onChange={(e) => setDirectUsername(e.target.value)}
                                        placeholder="Ex: sua_empresa"
                                        style={{
                                            width: '100%',
                                            padding: '10px 12px',
                                            borderRadius: '8px',
                                            backgroundColor: 'rgba(0, 0, 0, 0.4)',
                                            border: '1px solid rgba(255, 255, 255, 0.1)',
                                            color: '#ffffff',
                                            fontSize: '0.82rem',
                                            outline: 'none',
                                            boxSizing: 'border-box'
                                        }}
                                    />
                                    {directError && (
                                        <span style={{ fontSize: '0.74rem', color: '#f87171' }}>
                                            {directError}
                                        </span>
                                    )}
                                    <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                                        <button
                                            onClick={handleConnectDirect}
                                            disabled={isConnectingDirect || !directUsername.trim()}
                                            style={{
                                                flex: 1,
                                                padding: '9px 16px',
                                                borderRadius: '8px',
                                                backgroundColor: '#a855f7',
                                                color: '#ffffff',
                                                fontSize: '0.8rem',
                                                fontWeight: 600,
                                                border: 'none',
                                                cursor: isConnectingDirect ? 'not-allowed' : 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '6px'
                                            }}
                                        >
                                            {isConnectingDirect ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <CheckCircle2 size={14} />}
                                            {isConnectingDirect ? 'Vinculando...' : 'Conectar Perfil'}
                                        </button>
                                        <button
                                            onClick={() => {
                                                setShowDirectInput(false);
                                                setDirectError('');
                                            }}
                                            style={{
                                                padding: '9px 14px',
                                                borderRadius: '8px',
                                                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                                color: '#94a3b8',
                                                fontSize: '0.8rem',
                                                border: 'none',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            Cancelar
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Security note */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#64748b', fontSize: '0.77rem' }}>
                            <Lock size={12} />
                            <span>Usamos apenas as permissões necessárias. Nunca publicamos em seu nome sem autorização.</span>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div style={{ color: '#f8fafc', maxWidth: showCreateModal ? '1380px' : '1280px', margin: '0 auto', paddingBottom: showCreateModal ? '24px' : '70px', display: 'flex', flexDirection: 'column', gap: '28px' }}>
            {showCreateModal ? (
                <AutomationFlowBuilder
                    account={account}
                    posts={posts}
                    postsLoading={postsLoading}
                    initialPostId={builderInitialPostId}
                    refreshPosts={refreshPosts}
                    onReconnectInstagram={() => reconnectInstagram()}
                    onClose={() => {
                        setShowCreateModal(false);
                        setBuilderInitialPostId(undefined);
                    }}
                    onSave={handleSaveAutomation}
                />
            ) : (
                <>
                    {/* ── HEADER ── */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
                        <div style={{ flex: '1 1 500px', minWidth: '280px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '5px', flexWrap: 'wrap' }}>
                                <h1
                                    style={{
                                        display: 'inline-block',
                                        fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
                                        fontSize: 'clamp(1.65rem, 2.3vw, 2rem)',
                                        fontWeight: 500,
                                        margin: 0,
                                        letterSpacing: '-0.03em',
                                        lineHeight: 1.15,
                                        background: 'linear-gradient(90deg, #2563eb 0%, #4b7cf8 28%, #8eaefe 62%, #d5e2ff 86%, #ffffff 100%)',
                                        WebkitBackgroundClip: 'text',
                                        backgroundClip: 'text',
                                        WebkitTextFillColor: 'transparent',
                                        color: 'transparent'
                                    }}
                                >
                                    Automações de Conversão
                                </h1>
                                <span style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '4px 10px',
                                    borderRadius: '9999px',
                                    fontSize: '0.72rem',
                                    fontWeight: 600,
                                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                    color: '#34d399',
                                    border: '1px solid rgba(16, 185, 129, 0.28)'
                                }}>
                                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10b981', boxShadow: '0 0 8px #10b981' }} />
                                    Meta API Oficial
                                </span>
                            </div>
                            <p
                                style={{
                                    fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
                                    color: 'rgba(226, 232, 240, 0.65)',
                                    fontSize: '0.85rem',
                                    margin: 0
                                }}
                            >
                                Responda comentários instantaneamente, envie Directs automáticos com links e capture leads qualificados no CRM nativo da Bexly.
                            </p>
                        </div>

                {/* Right controls */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    {/* Connected Account Switcher Pills */}
                    {accounts.map(acc => {
                        const isActiveAcc = acc.id === account.id;
                        return (
                            <button
                                key={acc.id}
                                type="button"
                                data-no-glass="true"
                                onClick={() => selectAccount(acc.id)}
                                title={isActiveAcc ? `Conta ativa: @${acc.username}` : `Alternar para @${acc.username}`}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '10px',
                                    padding: '7px 14px',
                                    borderRadius: '12px',
                                    backgroundColor: isActiveAcc ? 'rgba(30, 58, 138, 0.42)' : 'rgba(15, 23, 42, 0.8)',
                                    border: isActiveAcc ? '1px solid rgba(96, 165, 250, 0.5)' : '1px solid rgba(255, 255, 255, 0.08)',
                                    backdropFilter: 'blur(12px)',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s ease'
                                }}
                            >
                                <img
                                    src={acc.profilePictureUrl}
                                    alt={acc.username}
                                    referrerPolicy="no-referrer"
                                    onError={(e) => {
                                        e.currentTarget.onerror = null;
                                        e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(acc.username || 'IG')}&background=2563eb&color=fff&size=150`;
                                    }}
                                    style={{ width: '26px', height: '26px', borderRadius: '50%', objectFit: 'cover' }}
                                />
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#ffffff' }}>@{acc.username}</span>
                                    <span style={{ fontSize: '0.68rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        <span style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                                        {isActiveAcc ? 'Conectado' : 'Alternar'}
                                    </span>
                                </div>
                            </button>
                        );
                    })}

                    {/* Add 2nd Account CTA when plan allows */}
                    {canAddMoreAccounts && (
                        <button
                            type="button"
                            onClick={handleOpenAddAccountModal}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '7px',
                                padding: '9px 14px',
                                borderRadius: '12px',
                                backgroundColor: 'rgba(59, 130, 246, 0.14)',
                                border: '1px dashed rgba(96, 165, 250, 0.45)',
                                color: '#bfdbfe',
                                fontWeight: 600,
                                fontSize: '0.8rem',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                        >
                            <UserPlus size={14} />
                            Adicionar conta ({accounts.length}/{planConfig.maxAccounts})
                        </button>
                    )}

                    {/* New Automation CTA */}
                    <button
                        onClick={() => handleOpenCreateModal(undefined)}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '9px 18px',
                            borderRadius: '12px',
                            backgroundColor: '#3b82f6',
                            color: '#ffffff',
                            fontWeight: 600,
                            fontSize: '0.82rem',
                            border: 'none',
                            cursor: 'pointer',
                            boxShadow: '0 4px 14px rgba(59, 130, 246, 0.35)',
                            transition: 'all 0.2s'
                        }}
                    >
                        <Plus size={15} />
                        Nova Automação
                    </button>
                </div>
            </div>

                    {planLimitNotice && (
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '14px',
                                padding: '12px 18px',
                                borderRadius: '14px',
                                background: 'rgba(245, 158, 11, 0.12)',
                                border: '1px solid rgba(245, 158, 11, 0.32)',
                                color: '#fde68a',
                                fontSize: '0.82rem'
                            }}
                        >
                            <span>{planLimitNotice}</span>
                            <button
                                type="button"
                                data-no-glass="true"
                                onClick={() => setPlanLimitNotice(null)}
                                style={{
                                    background: 'transparent',
                                    border: 'none',
                                    color: '#fde68a',
                                    fontSize: '0.78rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap'
                                }}
                            >
                                Fechar
                            </button>
                        </div>
                    )}

                    {/* ── CONNECTED ACCOUNT & PLAN LUMINOUS BANNER (Fundo luminoso com grid do Dashboard, sem onda azul) ── */}
                    <div
                        className="bexly-luminous-panel"
                        style={{
                            padding: '22px 28px',
                            minHeight: '104px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '24px'
                        }}
                    >
                        {/* Left Content Group: Instagram Badge + Username/Status + Divider + Plano Ativo */}
                        <div
                            style={{
                                position: 'relative',
                                zIndex: 2,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '24px',
                                flexWrap: 'wrap'
                            }}
                        >
                            {/* Instagram Account Identity */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                <div
                                    style={{
                                        width: '48px',
                                        height: '48px',
                                        borderRadius: '14px',
                                        background:
                                            'radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 6%, #fd5949 44%, #d6249f 64%, #285AEB 92%)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        boxShadow:
                                            '0 8px 22px -4px rgba(214, 36, 159, 0.42), inset 0 1px 1px rgba(255, 255, 255, 0.42)',
                                        flexShrink: 0
                                    }}
                                >
                                    <Instagram size={26} color="#ffffff" strokeWidth={2.1} />
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <span
                                        style={{
                                            fontSize: '1.08rem',
                                            fontWeight: 700,
                                            color: '#ffffff',
                                            letterSpacing: '-0.015em',
                                            lineHeight: 1.2
                                        }}
                                    >
                                        @{account.username}
                                    </span>
                                    <span
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            fontSize: '0.78rem',
                                            fontWeight: 500,
                                            color: '#34d399'
                                        }}
                                    >
                                        <span
                                            style={{
                                                width: '7px',
                                                height: '7px',
                                                borderRadius: '50%',
                                                backgroundColor: '#22c55e',
                                                boxShadow: '0 0 8px rgba(34, 197, 94, 0.8)'
                                            }}
                                        />
                                        Conectada
                                    </span>
                                </div>
                            </div>

                            {/* Vertical Divider */}
                            <div
                                style={{
                                    width: '1px',
                                    height: '42px',
                                    background: 'linear-gradient(180deg, transparent 0%, rgba(147, 197, 253, 0.22) 50%, transparent 100%)',
                                    flexShrink: 0
                                }}
                            />

                            {/* Plan Badge & Account Limits */}
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
                                <span
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        padding: '4px 14px',
                                        borderRadius: '9999px',
                                        background: planConfig.badgeStyle.background,
                                        border: planConfig.badgeStyle.border,
                                        boxShadow: planConfig.badgeStyle.boxShadow,
                                        color: planConfig.badgeStyle.color,
                                        fontSize: '0.76rem',
                                        fontWeight: 600,
                                        letterSpacing: '0.01em'
                                    }}
                                >
                                    {planConfig.label}
                                </span>
                                <span
                                    style={{
                                        fontSize: '0.8rem',
                                        color: 'rgba(203, 213, 225, 0.68)',
                                        fontWeight: 400
                                    }}
                                >
                                    {planConfig.summary} • {accounts.length}/{planConfig.maxAccounts}{' '}
                                    {planConfig.maxAccounts === 1 ? 'conta conectada' : 'contas conectadas'}
                                </span>
                            </div>
                        </div>

                        {/* Right Banner Controls: Multi-account Switcher & Add 2nd Account */}
                        <div
                            style={{
                                position: 'relative',
                                zIndex: 2,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                flexWrap: 'wrap'
                            }}
                        >
                            {accounts.length > 1 &&
                                accounts.map(acc => {
                                    const isActive = acc.id === account.id;
                                    return (
                                        <button
                                            key={acc.id}
                                            type="button"
                                            data-no-glass="true"
                                            onClick={() => selectAccount(acc.id)}
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '8px',
                                                padding: '8px 13px',
                                                borderRadius: '12px',
                                                background: isActive
                                                    ? 'rgba(59, 130, 246, 0.22)'
                                                    : 'rgba(15, 23, 42, 0.65)',
                                                border: isActive
                                                    ? '1px solid rgba(96, 165, 250, 0.52)'
                                                    : '1px solid rgba(255, 255, 255, 0.1)',
                                                color: '#ffffff',
                                                fontSize: '0.8rem',
                                                fontWeight: isActive ? 600 : 500,
                                                cursor: 'pointer'
                                            }}
                                        >
                                            <img
                                                src={acc.profilePictureUrl}
                                                alt={acc.username}
                                                referrerPolicy="no-referrer"
                                                onError={(e) => {
                                                    e.currentTarget.onerror = null;
                                                    e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(acc.username || 'IG')}&background=2563eb&color=fff&size=150`;
                                                }}
                                                style={{ width: '20px', height: '20px', borderRadius: '50%', objectFit: 'cover' }}
                                            />
                                            <span>@{acc.username}</span>
                                        </button>
                                    );
                                })}

                            {canAddMoreAccounts && (
                                <button
                                    type="button"
                                    onClick={handleOpenAddAccountModal}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        padding: '10px 16px',
                                        borderRadius: '12px',
                                        background: 'rgba(37, 99, 235, 0.2)',
                                        border: '1px solid rgba(96, 165, 250, 0.42)',
                                        color: '#ffffff',
                                        fontSize: '0.82rem',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        boxShadow: '0 6px 18px -6px rgba(37, 99, 235, 0.48)'
                                    }}
                                >
                                    <UserPlus size={15} color="#93c5fd" />
                                    Adicionar 2ª conta
                                </button>
                            )}
                        </div>
                    </div>

                    {/* ── TABS NAVIGATION (Mesmo efeito Liquid Glass deslizante dos ícones da sidebar) ── */}
                    <LayoutGroup id="marketing-tabs-liquid-glass">
                        <div
                            onMouseLeave={() => setHoveredTab(null)}
                            style={{
                                display: 'flex',
                                gap: '8px',
                                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                                paddingBottom: '12px',
                                overflowX: 'auto'
                            }}
                        >
                                {[
                                { id: 'regras', label: 'Regras de Automação', count: accountAutomations.length },
                                { id: 'posts', label: 'Posts & Reels Monitorados', count: posts.length },
                                { id: 'historico', label: 'Histórico de Disparos', count: logs.length },
                                { id: 'meta', label: 'Conexão & Webhook Meta' },
                            ].map(tab => {
                                const isSelected = activeTab === tab.id;
                                const isHovered = hoveredTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        data-no-glass="true"
                                        onClick={() => setActiveTab(tab.id as TabType)}
                                        onMouseEnter={() => setHoveredTab(tab.id as TabType)}
                                        style={{
                                            position: 'relative',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            padding: '9px 16px',
                                            borderRadius: '13px',
                                            backgroundColor: 'transparent',
                                            color: isSelected || isHovered ? '#ffffff' : 'rgba(255, 255, 255, 0.65)',
                                            border: 'none',
                                            fontSize: '0.84rem',
                                            fontWeight: isSelected ? 600 : 500,
                                            cursor: 'pointer',
                                            transition: 'color 0.18s ease',
                                            whiteSpace: 'nowrap'
                                        }}
                                    >
                                        {isSelected && (
                                            <motion.div
                                                layoutId="marketing-liquid-tab-active"
                                                transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.72 }}
                                                className="liquid-glass-tab-active"
                                            />
                                        )}
                                        {isHovered && !isSelected && (
                                            <motion.div
                                                layoutId="marketing-liquid-tab-hover"
                                                transition={{ type: 'spring', stiffness: 500, damping: 36, mass: 0.62 }}
                                                className="liquid-glass-tab-hover"
                                            />
                                        )}
                                        <span style={{ position: 'relative', zIndex: 2, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                                            {tab.label}
                                            {tab.count !== undefined && (
                                                <span style={{
                                                    padding: '2px 7px',
                                                    borderRadius: '999px',
                                                    fontSize: '0.7rem',
                                                    backgroundColor: isSelected ? 'rgba(255, 255, 255, 0.20)' : 'rgba(255, 255, 255, 0.08)',
                                                    border: '1px solid rgba(255, 255, 255, 0.14)',
                                                    color: '#ffffff',
                                                    fontFamily: 'monospace'
                                                }}>
                                                    {tab.count}
                                                </span>
                                            )}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </LayoutGroup>

                    {/* ── TAB 1: REGRAS DE AUTOMAÇÃO ── */}
                    {activeTab === 'regras' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                            {/* Filter and Search Bar */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '10px',
                                    backgroundColor: 'rgba(15, 23, 42, 0.8)',
                                    border: '1px solid rgba(255, 255, 255, 0.08)',
                                    borderRadius: '12px',
                                    padding: '9px 16px',
                                    flex: 1,
                                    maxWidth: '440px'
                                }}>
                                    <Search size={14} color="#64748b" />
                                    <input
                                        type="text"
                                        placeholder="Filtrar por nome, campanha ou palavra-chave..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        style={{ background: 'transparent', border: 'none', color: '#ffffff', outline: 'none', fontSize: '0.82rem', width: '100%' }}
                                    />
                                </div>

                                {/* Status Filter Buttons */}
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    backgroundColor: 'rgba(15, 23, 42, 0.8)',
                                    border: '1px solid rgba(255, 255, 255, 0.08)',
                                    borderRadius: '12px',
                                    padding: '4px'
                                }}>
                                    {(['all', 'active', 'paused'] as const).map(mode => (
                                        <button
                                            key={mode}
                                            onClick={() => setStatusFilter(mode)}
                                            style={{
                                                padding: '6px 14px',
                                                borderRadius: '8px',
                                                backgroundColor: statusFilter === mode ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
                                                color: statusFilter === mode ? '#ffffff' : '#94a3b8',
                                                border: 'none',
                                                fontSize: '0.78rem',
                                                fontWeight: statusFilter === mode ? 600 : 500,
                                                cursor: 'pointer',
                                                transition: 'all 0.15s'
                                            }}
                                        >
                                            {mode === 'all' ? 'Todos' : mode === 'active' ? 'Ativos' : 'Pausados'}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Empty State */}
                            {filteredAutomations.length === 0 && (
                                <div style={{
                                    backgroundColor: 'rgba(15, 23, 42, 0.5)',
                                    border: '1px dashed rgba(255, 255, 255, 0.12)',
                                    borderRadius: '20px',
                                    padding: '60px 24px',
                                    textAlign: 'center'
                                }}>
                                    <Zap size={40} color="#64748b" style={{ margin: '0 auto 14px' }} />
                                    <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '6px', color: '#ffffff' }}>Nenhuma automação encontrada</h3>
                                    <p style={{ color: '#94a3b8', fontSize: '0.85rem', marginBottom: '22px' }}>
                                        Não encontramos regras com os filtros selecionados. Crie uma nova regra de comentário para Direct automático.
                                    </p>
                                    <button
                                        onClick={() => handleOpenCreateModal(undefined)}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            padding: '10px 22px',
                                            borderRadius: '12px',
                                            backgroundColor: '#3b82f6',
                                            color: '#ffffff',
                                            fontWeight: 600,
                                            fontSize: '0.85rem',
                                            border: 'none',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        <Plus size={15} /> Criar Nova Automação
                                    </button>
                                </div>
                            )}

                            {/* List of Automations */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                {filteredAutomations.map(auto => {
                                    const targetPost = posts.find(p => p.id === auto.trigger.postId);
                                    const rawKeyword = auto.conditions[0]?.keyword || 'QUERO';
                                    const keyword = rawKeyword === '*' ? 'Qualquer palavra' : auto.conditions.map(c => c.keyword).join(', ');
                                    const action = auto.actions[0];
                                    const isActive = auto.status === 'active';

                                    return (
                                        <div
                                            key={auto.id}
                                            style={{
                                                backgroundColor: 'rgba(15, 23, 42, 0.75)',
                                                border: '1px solid rgba(255, 255, 255, 0.08)',
                                                borderRadius: '20px',
                                                padding: '24px',
                                                backdropFilter: 'blur(16px)',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '20px',
                                                transition: 'border-color 0.2s',
                                                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.25)'
                                            }}
                                        >
                                            {/* Top Line: Post Preview, Title, Status & Actions */}
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)', paddingBottom: '18px' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                                    {/* Media Thumbnail */}
                                                    <div style={{
                                                        position: 'relative',
                                                        width: '52px',
                                                        height: '52px',
                                                        borderRadius: '12px',
                                                        overflow: 'hidden',
                                                        backgroundColor: '#1e293b',
                                                        flexShrink: 0,
                                                        border: '1px solid rgba(255, 255, 255, 0.1)'
                                                    }}>
                                                        {targetPost?.mediaUrl ? (
                                                            <img
                                                                src={targetPost.mediaUrl}
                                                                alt="Thumbnail"
                                                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                            />
                                                        ) : (
                                                            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                                <Instagram size={22} color="#64748b" />
                                                            </div>
                                                        )}
                                                        <span style={{
                                                            position: 'absolute',
                                                            bottom: '2px',
                                                            right: '2px',
                                                            padding: '1px 4px',
                                                            borderRadius: '4px',
                                                            fontSize: '0.62rem',
                                                            fontWeight: 700,
                                                            backgroundColor: 'rgba(0, 0, 0, 0.75)',
                                                            color: '#ffffff'
                                                        }}>
                                                            {targetPost?.mediaType || 'POST'}
                                                        </span>
                                                    </div>

                                                    {/* Info */}
                                                    <div>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                                            <h3 style={{ fontSize: '1.05rem', fontWeight: 600, color: '#ffffff', margin: 0 }}>
                                                                {auto.name}
                                                            </h3>
                                                            <span style={{
                                                                padding: '3px 9px',
                                                                borderRadius: '6px',
                                                                fontSize: '0.72rem',
                                                                fontWeight: 500,
                                                                backgroundColor: 'rgba(255, 255, 255, 0.06)',
                                                                color: '#cbd5e1',
                                                                border: '1px solid rgba(255, 255, 255, 0.08)'
                                                            }}>
                                                                {auto.campaignName}
                                                            </span>
                                                        </div>
                                                        <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '4px 0 0 0' }}>
                                                            {targetPost ? `Publicação: "${targetPost.caption.substring(0, 55)}..."` : 'Todas as publicações recentes'}
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Status Switch & Actions */}
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                    {/* Status Badge */}
                                                    <button
                                                        onClick={() => toggleAutomationStatus(auto.id)}
                                                        style={{
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            gap: '6px',
                                                            padding: '7px 14px',
                                                            borderRadius: '10px',
                                                            backgroundColor: isActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255, 255, 255, 0.05)',
                                                            color: isActive ? '#10b981' : '#94a3b8',
                                                            border: `1px solid ${isActive ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255, 255, 255, 0.1)'}`,
                                                            fontSize: '0.78rem',
                                                            fontWeight: 600,
                                                            cursor: 'pointer'
                                                        }}
                                                    >
                                                        {isActive ? <Play size={12} fill="currentColor" /> : <Pause size={12} />}
                                                        {isActive ? 'Ativa' : 'Pausada'}
                                                    </button>

                                                    {/* Delete Button */}
                                                    <button
                                                        onClick={() => deleteAutomation(auto.id)}
                                                        style={{
                                                            padding: '7px 10px',
                                                            borderRadius: '10px',
                                                            backgroundColor: 'transparent',
                                                            color: '#64748b',
                                                            border: '1px solid transparent',
                                                            cursor: 'pointer'
                                                        }}
                                                        onMouseEnter={(e) => {
                                                            e.currentTarget.style.color = '#ef4444';
                                                            e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
                                                        }}
                                                        onMouseLeave={(e) => {
                                                            e.currentTarget.style.color = '#64748b';
                                                            e.currentTarget.style.backgroundColor = 'transparent';
                                                        }}
                                                        title="Excluir automação"
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Middle: The Automation Flow Pipeline */}
                                            <div style={{
                                                display: 'grid',
                                                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                                                gap: '14px'
                                            }}>
                                                {/* Step 1: Gatilho */}
                                                <div style={{
                                                    padding: '16px',
                                                    borderRadius: '14px',
                                                    backgroundColor: '#020617',
                                                    border: '1px solid rgba(255, 255, 255, 0.05)'
                                                }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem', fontWeight: 600, color: '#60a5fa', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                        <MessageSquare size={14} />
                                                        <span>Gatilho de Comentário</span>
                                                    </div>
                                                    <div style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
                                                        Palavra-chave detectada:
                                                        <span style={{
                                                            marginLeft: '8px',
                                                            padding: '3px 10px',
                                                            borderRadius: '6px',
                                                            backgroundColor: 'rgba(59, 130, 246, 0.15)',
                                                            color: '#60a5fa',
                                                            fontFamily: 'monospace',
                                                            fontWeight: 700,
                                                            fontSize: '0.82rem',
                                                            border: '1px solid rgba(59, 130, 246, 0.3)'
                                                        }}>
                                                            "{keyword}"
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Step 2: Resposta Pública */}
                                                <div style={{
                                                    padding: '16px',
                                                    borderRadius: '14px',
                                                    backgroundColor: '#020617',
                                                    border: '1px solid rgba(255, 255, 255, 0.05)'
                                                }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem', fontWeight: 600, color: '#10b981', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                        <CornerDownRight size={14} />
                                                        <span>Resposta no Post</span>
                                                    </div>
                                                    <p style={{ fontSize: '0.82rem', color: '#cbd5e1', fontStyle: 'italic', margin: 0, lineHeight: 1.4 }}>
                                                        "{action?.publicCommentReply?.replyTemplates[0] || 'Enviado no seu direct! 🚀'}"
                                                    </p>
                                                </div>

                                                {/* Step 3: Direct Message */}
                                                <div style={{
                                                    padding: '16px',
                                                    borderRadius: '14px',
                                                    backgroundColor: '#020617',
                                                    border: '1px solid rgba(255, 255, 255, 0.05)'
                                                }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', fontWeight: 600, color: '#a855f7', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                            <Send size={14} />
                                                            <span>Direct Message (DM)</span>
                                                        </span>
                                                        {action?.ctaButton && (
                                                            <span style={{ fontSize: '0.7rem', color: '#06b6d4', display: 'flex', alignItems: 'center', gap: '4px', textTransform: 'none', fontWeight: 600 }}>
                                                                <ExternalLink size={11} /> Link VIP
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p style={{ fontSize: '0.82rem', color: '#cbd5e1', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', lineHeight: 1.4 }}>
                                                        {action?.messageTemplate || 'Mensagem automática enviada via Direct...'}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Bottom: Performance Metrics Strip */}
                                            <div style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                flexWrap: 'wrap',
                                                gap: '14px',
                                                paddingTop: '16px',
                                                borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                                                fontSize: '0.82rem'
                                            }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '24px', color: '#94a3b8' }}>
                                                    <div>
                                                        <span style={{ color: '#64748b', marginRight: '6px' }}>Comentários:</span>
                                                        <strong style={{ color: '#ffffff', fontFamily: 'monospace' }}>{auto.metrics.commentsDetected}</strong>
                                                    </div>
                                                    <div>
                                                        <span style={{ color: '#64748b', marginRight: '6px' }}>DMs:</span>
                                                        <strong style={{ color: '#a855f7', fontFamily: 'monospace' }}>{auto.metrics.dmsSent}</strong>
                                                    </div>
                                                    <div>
                                                        <span style={{ color: '#64748b', marginRight: '6px' }}>Leads no CRM:</span>
                                                        <strong style={{ color: '#06b6d4', fontFamily: 'monospace' }}>{auto.metrics.leadsGenerated}</strong>
                                                    </div>
                                                </div>

                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Taxa de Conversão:</span>
                                                    <span style={{
                                                        padding: '3px 10px',
                                                        borderRadius: '20px',
                                                        fontSize: '0.78rem',
                                                        fontWeight: 700,
                                                        fontFamily: 'monospace',
                                                        backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                                        color: '#10b981',
                                                        border: '1px solid rgba(16, 185, 129, 0.25)'
                                                    }}>
                                                        {auto.metrics.conversionRate}%
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* ── TAB 2: POSTS & REELS MONITORADOS ── */}
                    {activeTab === 'posts' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                                <div>
                                    <p style={{ color: '#94a3b8', fontSize: '0.84rem', margin: 0 }}>
                                        Publicações oficiais sincronizadas via Instagram Graph API da conta @{account.username}.
                                    </p>
                                    <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
                                        Selecione qualquer post para anexar regras de resposta automática e disparo de Direct.
                                    </span>
                                </div>
                                <button
                                    onClick={() => refreshPosts()}
                                    disabled={postsLoading}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '8px 16px',
                                        borderRadius: '10px',
                                        backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                        color: '#e2e8f0',
                                        border: '1px solid rgba(255, 255, 255, 0.1)',
                                        fontSize: '0.8rem',
                                        fontWeight: 500,
                                        cursor: postsLoading ? 'not-allowed' : 'pointer'
                                    }}
                                >
                                    {postsLoading ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <RefreshCw size={13} />}
                                    {postsLoading ? 'Sincronizando...' : 'Sincronizar Feed'}
                                </button>
                            </div>

                            {/* Category Filter for Tab 2 */}
                            {posts.length > 0 && (() => {
                                const feedPosts = posts.filter(p => !p.isStory && p.mediaType !== 'STORY' && p.mediaType !== 'VIDEO');
                                const reelPosts = posts.filter(p => p.mediaType === 'VIDEO');
                                const storyPosts = posts.filter(p => p.isStory || p.mediaType === 'STORY');

                                return (
                                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                        {[
                                            { key: 'all', label: `Todos (${posts.length})` },
                                            { key: 'feed', label: `📸 Feed (${feedPosts.length})` },
                                            { key: 'reels', label: `🎬 Reels (${reelPosts.length})` },
                                            { key: 'stories', label: `⏳ Stories Recentes 24h (${storyPosts.length})` }
                                        ].map(tab => (
                                            <button
                                                key={tab.key}
                                                onClick={() => setPostCategoryFilter(tab.key as any)}
                                                style={{
                                                    padding: '7px 14px',
                                                    borderRadius: '10px',
                                                    fontSize: '0.78rem',
                                                    fontWeight: 600,
                                                    cursor: 'pointer',
                                                    border: 'none',
                                                    backgroundColor: postCategoryFilter === tab.key ? '#3b82f6' : 'rgba(255, 255, 255, 0.05)',
                                                    color: postCategoryFilter === tab.key ? '#ffffff' : '#94a3b8',
                                                    transition: 'all 0.15s'
                                                }}
                                            >
                                                {tab.label}
                                            </button>
                                        ))}
                                    </div>
                                );
                            })()}

                            {posts.length === 0 ? (
                                <div style={{
                                    backgroundColor: 'rgba(15, 23, 42, 0.7)',
                                    border: '1px solid rgba(239, 68, 68, 0.25)',
                                    borderRadius: '20px',
                                    padding: '48px 24px',
                                    textAlign: 'center',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: '14px',
                                    backdropFilter: 'blur(16px)'
                                }}>
                                    <div style={{ width: '60px', height: '60px', borderRadius: '18px', backgroundColor: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <Instagram size={30} color="#f87171" />
                                    </div>
                                    <h3 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0, color: '#ffffff' }}>
                                        Nenhuma publicação sincronizada para @{account.username}
                                    </h3>
                                    <p style={{ color: '#cbd5e1', fontSize: '0.88rem', maxWidth: '580px', margin: 0, lineHeight: 1.6 }}>
                                        Conecte sua conta com o Login Oficial do Instagram para sincronizar sua foto de perfil oficial, posts, reels e stories em tempo real com segurança.
                                    </p>

                                    <div style={{ display: 'flex', gap: '12px', marginTop: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                        <button
                                            onClick={() => reconnectInstagram()}
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '8px',
                                                padding: '11px 22px',
                                                borderRadius: '12px',
                                                backgroundColor: '#3b82f6',
                                                color: '#ffffff',
                                                fontWeight: 600,
                                                fontSize: '0.86rem',
                                                border: 'none',
                                                cursor: 'pointer',
                                                boxShadow: '0 4px 14px rgba(59, 130, 246, 0.4)'
                                            }}
                                        >
                                            <Instagram size={16} />
                                            <span>Conectar Instagram Oficial</span>
                                        </button>

                                        <button
                                            onClick={() => refreshPosts()}
                                            disabled={postsLoading}
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '8px',
                                                padding: '11px 16px',
                                                borderRadius: '12px',
                                                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                                                color: '#94a3b8',
                                                fontWeight: 500,
                                                fontSize: '0.84rem',
                                                border: '1px solid rgba(255, 255, 255, 0.08)',
                                                cursor: postsLoading ? 'not-allowed' : 'pointer'
                                            }}
                                        >
                                            {postsLoading ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <RefreshCw size={14} />}
                                            {postsLoading ? 'Sincronizando...' : 'Tentar Novamente'}
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
                                    {posts
                                        .filter(p => {
                                            if (postCategoryFilter === 'feed') return !p.isStory && p.mediaType !== 'STORY' && p.mediaType !== 'VIDEO';
                                            if (postCategoryFilter === 'reels') return p.mediaType === 'VIDEO';
                                            if (postCategoryFilter === 'stories') return p.isStory || p.mediaType === 'STORY';
                                            return true;
                                        })
                                        .map(post => {
                                            const isAutomated = accountAutomations.some(a => a.trigger.postId === post.id);
                                            const isStory = post.isStory || post.mediaType === 'STORY';
                                            const isReel = post.mediaType === 'VIDEO';

                                            return (
                                                <div
                                                    key={post.id}
                                                    style={{
                                                        backgroundColor: 'rgba(15, 23, 42, 0.75)',
                                                        border: isStory ? '1px solid rgba(236, 72, 153, 0.3)' : '1px solid rgba(255, 255, 255, 0.08)',
                                                        borderRadius: '20px',
                                                        overflow: 'hidden',
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        justifyContent: 'space-between',
                                                        backdropFilter: 'blur(16px)'
                                                    }}
                                                >
                                                    <div>
                                                        <div style={{ position: 'relative', height: '190px', backgroundColor: '#020617', overflow: 'hidden' }}>
                                                            <img
                                                                src={post.mediaUrl}
                                                                alt="Post media"
                                                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                            />
                                                            <span style={{
                                                                position: 'absolute',
                                                                top: '12px',
                                                                left: '12px',
                                                                padding: '3px 9px',
                                                                borderRadius: '6px',
                                                                fontSize: '0.68rem',
                                                                fontWeight: 700,
                                                                background: isStory
                                                                    ? 'linear-gradient(45deg, #f09433, #dc2743, #bc1888)'
                                                                    : isReel
                                                                        ? 'rgba(15, 23, 42, 0.9)'
                                                                        : 'rgba(0, 0, 0, 0.75)',
                                                                color: '#ffffff'
                                                            }}>
                                                                {isStory ? `⏳ Story (${post.expiresInHours || 24}h)` : isReel ? '🎬 Reel' : '📸 Feed'}
                                                            </span>
                                                            {isAutomated ? (
                                                                <span style={{
                                                                    position: 'absolute',
                                                                    top: '12px',
                                                                    right: '12px',
                                                                    padding: '4px 10px',
                                                                    borderRadius: '8px',
                                                                    fontSize: '0.72rem',
                                                                    fontWeight: 600,
                                                                    backgroundColor: 'rgba(16, 185, 129, 0.9)',
                                                                    color: '#ffffff',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '5px'
                                                                }}>
                                                                    <Zap size={11} /> Automação Ativa
                                                                </span>
                                                            ) : (
                                                                <span style={{
                                                                    position: 'absolute',
                                                                    top: '12px',
                                                                    right: '12px',
                                                                    padding: '4px 10px',
                                                                    borderRadius: '8px',
                                                                    fontSize: '0.72rem',
                                                                    fontWeight: 500,
                                                                    backgroundColor: 'rgba(0, 0, 0, 0.65)',
                                                                    color: '#94a3b8'
                                                                }}>
                                                                    Sem Automação
                                                                </span>
                                                            )}
                                                        </div>

                                                        <div style={{ padding: '18px' }}>
                                                            <p style={{ fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.5, margin: 0, minHeight: '44px' }}>
                                                                {post.caption || 'Sem legenda'}
                                                            </p>

                                                            <div style={{ display: 'flex', gap: '16px', marginTop: '12px', fontSize: '0.76rem', color: '#64748b' }}>
                                                                <span>💬 {post.commentsCount} comentários</span>
                                                                <span>❤️ {post.likeCount} curtidas</span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div style={{ padding: '0 18px 18px 18px' }}>
                                                        <button
                                                            onClick={() => handleOpenCreateModal(post.id)}
                                                            style={{
                                                                width: '100%',
                                                                padding: '10px',
                                                                borderRadius: '12px',
                                                                backgroundColor: 'rgba(59, 130, 246, 0.12)',
                                                                color: '#60a5fa',
                                                                border: '1px solid rgba(59, 130, 246, 0.25)',
                                                                fontWeight: 600,
                                                                fontSize: '0.82rem',
                                                                cursor: 'pointer',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                gap: '6px'
                                                            }}
                                                        >
                                                            <Plus size={14} /> Criar Automação Neste Post
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── TAB 3: HISTÓRICO DE DISPAROS ── */}
                    {activeTab === 'historico' && (
                        <div style={{
                            backgroundColor: 'rgba(15, 23, 42, 0.75)',
                            border: '1px solid rgba(255, 255, 255, 0.08)',
                            borderRadius: '20px',
                            overflow: 'hidden',
                            backdropFilter: 'blur(16px)'
                        }}>
                            <div style={{ padding: '20px 24px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                    <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#ffffff', margin: 0 }}>Log de Execuções em Tempo Real</h3>
                                    <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '4px 0 0 0' }}>Auditoria de cada comentário captado e Direct enviado</p>
                                </div>
                                <span style={{ fontSize: '0.78rem', color: '#94a3b8', fontFamily: 'monospace' }}>{logs.length} eventos registrados</span>
                            </div>

                            <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                                    <thead>
                                        <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.06)', color: '#64748b', backgroundColor: 'rgba(255, 255, 255, 0.02)' }}>
                                            <th style={{ padding: '14px 24px', fontWeight: 600 }}>Usuário</th>
                                            <th style={{ padding: '14px 18px', fontWeight: 600 }}>Comentário Captado</th>
                                            <th style={{ padding: '14px 18px', fontWeight: 600 }}>Palavra-Chave</th>
                                            <th style={{ padding: '14px 18px', fontWeight: 600 }}>Status de Entrega</th>
                                            <th style={{ padding: '14px 24px', fontWeight: 600, textAlign: 'right' }}>Data / Hora</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {logs.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} style={{ padding: '48px 24px', textAlign: 'center', color: '#94a3b8' }}>
                                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                                        <Activity size={28} color="#64748b" />
                                                        <span style={{ fontWeight: 500, color: '#e2e8f0', fontSize: '0.9rem' }}>Nenhum disparo registrado ainda</span>
                                                        <span style={{ fontSize: '0.78rem', color: '#64748b', maxWidth: '420px' }}>
                                                            Quando seguidores comentarem nos posts monitorados com a palavra-chave configurada, os disparos de DM e logs aparecerão aqui em tempo real.
                                                        </span>
                                                    </div>
                                                </td>
                                            </tr>
                                        ) : (
                                            logs.map(log => (
                                                <tr key={log.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)' }}>
                                                    <td style={{ padding: '16px 24px', fontWeight: 600, color: '#ffffff' }}>
                                                        @{log.instagramUsername}
                                                    </td>
                                                    <td style={{ padding: '16px 18px', color: '#cbd5e1' }}>
                                                        "{log.commentText}"
                                                    </td>
                                                    <td style={{ padding: '16px 18px' }}>
                                                        <span style={{ padding: '3px 8px', borderRadius: '6px', fontFamily: 'monospace', fontWeight: 700, fontSize: '0.78rem', backgroundColor: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', border: '1px solid rgba(59, 130, 246, 0.25)' }}>
                                                            {log.matchedKeyword}
                                                        </span>
                                                    </td>
                                                    <td style={{ padding: '16px 18px' }}>
                                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '3px 10px', borderRadius: '20px', fontSize: '0.72rem', fontWeight: 600, backgroundColor: 'rgba(16, 185, 129, 0.12)', color: '#10b981', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
                                                            <CheckCircle2 size={12} /> Entregue (Meta API)
                                                        </span>
                                                    </td>
                                                    <td style={{ padding: '16px 24px', color: '#64748b', textAlign: 'right', fontFamily: 'monospace' }}>
                                                        {log.timestamp}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* ── TAB 4: CONEXÃO & WEBHOOK META ── */}
                    {activeTab === 'meta' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px' }}>
                            {/* Meta API Settings */}
                            <div style={{
                                backgroundColor: 'rgba(15, 23, 42, 0.75)',
                                border: '1px solid rgba(255, 255, 255, 0.08)',
                                borderRadius: '20px',
                                padding: '28px',
                                backdropFilter: 'blur(16px)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '20px'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                    <div style={{ width: '42px', height: '42px', borderRadius: '12px', backgroundColor: 'rgba(59, 130, 246, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <ShieldCheck size={22} color="#60a5fa" />
                                    </div>
                                    <div>
                                        <h3 style={{ fontSize: '1.05rem', fontWeight: 600, color: '#ffffff', margin: 0 }}>Credenciais da Meta Graph API</h3>
                                        <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '4px 0 0 0' }}>Conexão oficial v21.0 ativa com autorização empresarial</p>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.82rem' }}>
                                    <div style={{ padding: '14px', borderRadius: '12px', backgroundColor: '#020617', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                                        <span style={{ color: '#64748b', fontSize: '0.72rem', display: 'block', marginBottom: '4px' }}>Instagram App ID</span>
                                        <span style={{ color: '#ffffff', fontFamily: 'monospace', fontWeight: 600 }}>
                                            {import.meta.env.VITE_META_APP_ID || '1734960207599537'}
                                        </span>
                                    </div>

                                    <div style={{ padding: '14px', borderRadius: '12px', backgroundColor: '#020617', border: '1px solid rgba(255, 255, 255, 0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <span style={{ color: '#64748b', fontSize: '0.72rem', display: 'block', marginBottom: '4px' }}>Segurança do Token</span>
                                            <span style={{ color: '#10b981', fontWeight: 600 }}>Criptografia AES-256-GCM Nativa</span>
                                        </div>
                                        <CheckCircle2 size={18} color="#10b981" />
                                    </div>

                                    <div style={{ padding: '14px', borderRadius: '12px', backgroundColor: '#020617', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                                        <span style={{ color: '#64748b', fontSize: '0.72rem', display: 'block', marginBottom: '4px' }}>Permissões Autorizadas</span>
                                        <span style={{ color: '#cbd5e1', fontFamily: 'monospace', fontSize: '0.76rem' }}>
                                            instagram_manage_comments, instagram_manage_messages
                                        </span>
                                    </div>
                                </div>

                                <button
                                    onClick={() => reconnectInstagram()}
                                    style={{
                                        width: '100%',
                                        padding: '12px',
                                        borderRadius: '12px',
                                        backgroundColor: '#3b82f6',
                                        color: '#ffffff',
                                        fontWeight: 600,
                                        fontSize: '0.84rem',
                                        border: 'none',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '8px',
                                        marginTop: '4px'
                                    }}
                                >
                                    <RefreshCw size={14} /> Renovar / Reconectar Conta Meta
                                </button>
                            </div>

                            {/* Connected Instagram Accounts (1 or 2 depending on plan) */}
                            {accounts.map(acc => {
                                const isActiveAcc = acc.id === account.id;
                                return (
                                    <div
                                        key={acc.id}
                                        style={{
                                            backgroundColor: 'rgba(15, 23, 42, 0.75)',
                                            border: isActiveAcc ? '1px solid rgba(96, 165, 250, 0.45)' : '1px solid rgba(255, 255, 255, 0.08)',
                                            borderRadius: '20px',
                                            padding: '28px',
                                            backdropFilter: 'blur(16px)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '20px'
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                                <img
                                                    src={acc.profilePictureUrl}
                                                    alt={acc.name}
                                                    referrerPolicy="no-referrer"
                                                    onError={(e) => {
                                                        e.currentTarget.onerror = null;
                                                        e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(acc.username || 'IG')}&background=2563eb&color=fff&size=150`;
                                                    }}
                                                    style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover' }}
                                                />
                                                <div>
                                                    <h3 style={{ fontSize: '1.05rem', fontWeight: 600, color: '#ffffff', margin: 0 }}>{acc.name}</h3>
                                                    <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '2px 0 0 0' }}>@{acc.username} • Perfil Comercial</p>
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.72rem', color: '#10b981', marginTop: '4px' }}>
                                                        <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                                                        Respostas públicas e privadas liberadas
                                                    </span>
                                                </div>
                                            </div>
                                            {isActiveAcc && (
                                                <span style={{
                                                    padding: '4px 10px',
                                                    borderRadius: '999px',
                                                    fontSize: '0.7rem',
                                                    fontWeight: 600,
                                                    backgroundColor: 'rgba(59, 130, 246, 0.16)',
                                                    border: '1px solid rgba(96, 165, 250, 0.35)',
                                                    color: '#93c5fd'
                                                }}>
                                                    Em uso
                                                </span>
                                            )}
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', fontSize: '0.82rem' }}>
                                            <div style={{ padding: '14px', borderRadius: '12px', backgroundColor: '#020617', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                                                <span style={{ color: '#64748b', fontSize: '0.72rem', display: 'block', marginBottom: '4px' }}>Seguidores</span>
                                                <span style={{ fontSize: '1.3rem', fontWeight: 700, color: '#ffffff', fontFamily: 'monospace' }}>
                                                    {acc.followersCount.toLocaleString('pt-BR')}
                                                </span>
                                            </div>
                                            <div style={{ padding: '14px', borderRadius: '12px', backgroundColor: '#020617', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                                                <span style={{ color: '#64748b', fontSize: '0.72rem', display: 'block', marginBottom: '4px' }}>Publicações</span>
                                                <span style={{ fontSize: '1.3rem', fontWeight: 700, color: '#ffffff', fontFamily: 'monospace' }}>
                                                    {acc.mediaCount}
                                                </span>
                                            </div>
                                        </div>

                                        <div style={{ display: 'flex', gap: '10px', marginTop: 'auto' }}>
                                            {!isActiveAcc && (
                                                <button
                                                    type="button"
                                                    onClick={() => selectAccount(acc.id)}
                                                    style={{
                                                        flex: 1,
                                                        padding: '12px',
                                                        borderRadius: '12px',
                                                        backgroundColor: 'rgba(59, 130, 246, 0.16)',
                                                        color: '#93c5fd',
                                                        border: '1px solid rgba(96, 165, 250, 0.35)',
                                                        fontWeight: 600,
                                                        fontSize: '0.84rem',
                                                        cursor: 'pointer'
                                                    }}
                                                >
                                                    Usar Esta Conta
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => disconnectInstagram(acc.id)}
                                                style={{
                                                    flex: 1,
                                                    padding: '12px',
                                                    borderRadius: '12px',
                                                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                                    color: '#ef4444',
                                                    border: '1px solid rgba(239, 68, 68, 0.25)',
                                                    fontWeight: 600,
                                                    fontSize: '0.84rem',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                Desconectar Esta Conta
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}

                            {/* Add 2nd Account Card when plan permits */}
                            {canAddMoreAccounts && (
                                <div style={{
                                    backgroundColor: 'rgba(15, 23, 42, 0.55)',
                                    border: '1px dashed rgba(96, 165, 250, 0.38)',
                                    borderRadius: '20px',
                                    padding: '28px',
                                    backdropFilter: 'blur(16px)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'space-between',
                                    gap: '18px'
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                        <div style={{
                                            width: '48px',
                                            height: '48px',
                                            borderRadius: '14px',
                                            backgroundColor: 'rgba(59, 130, 246, 0.14)',
                                            border: '1px solid rgba(96, 165, 250, 0.32)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}>
                                            <UserPlus size={22} color="#93c5fd" />
                                        </div>
                                        <div>
                                            <h3 style={{ fontSize: '1.05rem', fontWeight: 600, color: '#ffffff', margin: 0 }}>
                                                Adicionar outra conta ({accounts.length}/{planConfig.maxAccounts})
                                            </h3>
                                            <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '4px 0 0 0' }}>
                                                Seu {planConfig.label} permite conectar até {planConfig.maxAccounts} contas com automações ilimitadas.
                                            </p>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleOpenAddAccountModal}
                                        style={{
                                            width: '100%',
                                            padding: '13px',
                                            borderRadius: '12px',
                                            backgroundColor: '#3b82f6',
                                            color: '#ffffff',
                                            border: 'none',
                                            fontWeight: 600,
                                            fontSize: '0.86rem',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '8px',
                                            boxShadow: '0 6px 20px -4px rgba(59, 130, 246, 0.45)',
                                            marginTop: 'auto'
                                        }}
                                    >
                                        <Plus size={16} />
                                        Conectar 2ª Conta do Instagram
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                </>
            )}

            {/* ── MODAL: ADICIONAR NOVA CONTA DO INSTAGRAM (Plano Black) ── */}
            {showAddAccountModal && (
                <div
                    onClick={() => setShowAddAccountModal(false)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(2, 6, 23, 0.78)',
                        backdropFilter: 'blur(10px)',
                        WebkitBackdropFilter: 'blur(10px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '20px',
                        zIndex: 1200
                    }}
                >
                    <div
                        onClick={e => e.stopPropagation()}
                        style={{
                            width: '100%',
                            maxWidth: '460px',
                            borderRadius: '24px',
                            background: 'linear-gradient(155deg, rgba(15, 23, 42, 0.98) 0%, rgba(7, 11, 22, 0.99) 100%)',
                            border: '1px solid rgba(96, 165, 250, 0.28)',
                            boxShadow: '0 24px 64px -16px rgba(0, 0, 0, 0.85), 0 0 40px -12px rgba(59, 130, 246, 0.25)',
                            padding: '28px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '20px',
                            color: '#ffffff'
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div style={{
                                    width: '44px',
                                    height: '44px',
                                    borderRadius: '14px',
                                    background: 'linear-gradient(135deg, #833ab4 0%, #fd1d1d 50%, #fcb045 100%)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0
                                }}>
                                    <Instagram size={22} color="#ffffff" />
                                </div>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
                                        Conectar 2ª conta do Instagram
                                    </h3>
                                    <p style={{ margin: '3px 0 0 0', fontSize: '0.78rem', color: '#94a3b8' }}>
                                        {planConfig.label} • {accounts.length} de {planConfig.maxAccounts} contas em uso
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                data-no-glass="true"
                                onClick={() => setShowAddAccountModal(false)}
                                style={{
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '10px',
                                    background: 'rgba(255, 255, 255, 0.06)',
                                    border: '1px solid rgba(255, 255, 255, 0.1)',
                                    color: '#cbd5e1',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer'
                                }}
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => reconnectInstagram(undefined, 'instagram')}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '10px',
                                padding: '14px 20px',
                                borderRadius: '14px',
                                border: 'none',
                                cursor: 'pointer',
                                background: 'linear-gradient(135deg, #833ab4 0%, #fd1d1d 50%, #fcb045 100%)',
                                color: '#ffffff',
                                fontWeight: 700,
                                fontSize: '0.9rem',
                                boxShadow: '0 8px 28px rgba(168, 85, 247, 0.4)'
                            }}
                        >
                            <Instagram size={18} />
                            Conectar com Instagram (Login Oficial)
                        </button>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(255, 255, 255, 0.08)' }} />
                            <span style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                ou vincular por @username
                            </span>
                            <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(255, 255, 255, 0.08)' }} />
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <input
                                type="text"
                                placeholder="Ex: @sua_segunda_conta"
                                value={addUsernameInput}
                                onChange={e => setAddUsernameInput(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleAddSecondDirectAccount()}
                                style={{
                                    width: '100%',
                                    boxSizing: 'border-box',
                                    padding: '12px 14px',
                                    borderRadius: '12px',
                                    backgroundColor: '#020617',
                                    border: '1px solid rgba(96, 165, 250, 0.25)',
                                    color: '#ffffff',
                                    fontSize: '0.88rem',
                                    outline: 'none'
                                }}
                            />
                            {addAccountError && (
                                <span style={{ fontSize: '0.76rem', color: '#f87171' }}>{addAccountError}</span>
                            )}
                            <button
                                type="button"
                                disabled={isAddingSecondAccount || !addUsernameInput.trim()}
                                onClick={handleAddSecondDirectAccount}
                                style={{
                                    width: '100%',
                                    padding: '12px',
                                    borderRadius: '12px',
                                    backgroundColor: '#3b82f6',
                                    border: 'none',
                                    color: '#ffffff',
                                    fontWeight: 600,
                                    fontSize: '0.86rem',
                                    cursor: isAddingSecondAccount || !addUsernameInput.trim() ? 'not-allowed' : 'pointer',
                                    opacity: isAddingSecondAccount || !addUsernameInput.trim() ? 0.6 : 1
                                }}
                            >
                                {isAddingSecondAccount ? 'Conectando...' : 'Adicionar Conta Agora'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
