import React, { useState, useRef, useEffect } from 'react';
import {
    ChevronRight,
    ChevronLeft,
    MessageCircle,
    ListFilter,
    Mail,
    Plus,
    X,
    Radio,
    RefreshCw,
    CheckCircle2,
    Phone,
    Video,
    Heart,
    Send,
    Bookmark,
    MoreHorizontal,
    Link2,
    Sparkles,
    Trash2
} from 'lucide-react';
import type { InstagramAccount, InstagramPost } from '../types/instagramAutomation';

export interface AutomationBuilderPayload {
    name: string;
    postSelectionMode: 'all' | 'specific';
    postId: string;
    keywordMode: 'specific' | 'any';
    keywords: string[];
    publicReplyEnabled: boolean;
    publicReply: string;
    message: string;
    ctaEnabled: boolean;
    ctaText: string;
    ctaUrl: string;
}

interface AutomationFlowBuilderProps {
    account: InstagramAccount | null;
    posts: InstagramPost[];
    postsLoading: boolean;
    initialPostId?: string;
    refreshPosts: () => Promise<void>;
    onReconnectInstagram: () => void;
    onClose: () => void;
    onSave: (payload: AutomationBuilderPayload) => void;
}

const FlowConnectorArrow = () => (
    <div
        style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '38px',
            flexShrink: 0,
            userSelect: 'none'
        }}
        aria-hidden="true"
    >
        <svg width="20" height="36" viewBox="0 0 20 36" fill="none">
            <line x1="10" y1="2" x2="10" y2="30" stroke="rgba(148, 163, 184, 0.42)" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M5.5 25.5L10 30.5L14.5 25.5" stroke="rgba(148, 163, 184, 0.55)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    </div>
);

export const AutomationFlowBuilder: React.FC<AutomationFlowBuilderProps> = ({
    account,
    posts,
    postsLoading,
    initialPostId,
    refreshPosts,
    onReconnectInstagram,
    onClose,
    onSave
}) => {
    const [ruleName, setRuleName] = useState('');
    const [postSelectionMode, setPostSelectionMode] = useState<'all' | 'specific'>(
        initialPostId && initialPostId !== 'all' ? 'specific' : (posts.length > 0 ? 'specific' : 'all')
    );
    const [selectedPostId, setSelectedPostId] = useState<string>(
        initialPostId && initialPostId !== 'all' ? initialPostId : (posts[0]?.id || 'all')
    );
    const [showAllPosts, setShowAllPosts] = useState(false);
    const [postCategoryFilter, setPostCategoryFilter] = useState<'all' | 'feed' | 'reels' | 'stories'>('all');

    const [keywordMode, setKeywordMode] = useState<'specific' | 'any'>('specific');
    const [keywords, setKeywords] = useState<string[]>(['QUERO']);
    const [keywordInput, setKeywordInput] = useState('');
    const keywordInputRef = useRef<HTMLInputElement>(null);

    const [message, setMessage] = useState(
        'Olá, {{nome}}! 👋 Obrigado pelo interesse!\n\nClique no botão abaixo para acessar o link que separei para você 👇'
    );
    const [ctaEnabled, setCtaEnabled] = useState(true);
    const [ctaText, setCtaText] = useState('Acessar Link');
    const [ctaUrl, setCtaUrl] = useState('https://bexly.com.br/acesso-vip');

    const [publicReplyEnabled, setPublicReplyEnabled] = useState(true);
    const [publicReply, setPublicReply] = useState('Acabei de te enviar no Direct! 🚀 Confere lá!');

    const [previewTab, setPreviewTab] = useState<'post' | 'comments' | 'dm' | 'story'>('dm');
    const [validationError, setValidationError] = useState('');
    const [profilePicError, setProfilePicError] = useState(false);

    useEffect(() => {
        setProfilePicError(false);
    }, [account?.profilePictureUrl]);

    const username = account?.username || 'bexlybr';
    const profilePic = !profilePicError ? account?.profilePictureUrl : undefined;

    const feedPosts = posts.filter(p => !p.isStory && p.mediaType !== 'STORY' && p.mediaType !== 'VIDEO');
    const reelPosts = posts.filter(p => p.mediaType === 'VIDEO');
    const storyPosts = posts.filter(p => p.isStory || p.mediaType === 'STORY');

    const filteredPosts = postCategoryFilter === 'feed'
        ? feedPosts
        : postCategoryFilter === 'reels'
        ? reelPosts
        : postCategoryFilter === 'stories'
        ? storyPosts
        : posts;

    const displayedPosts = showAllPosts ? filteredPosts : filteredPosts.slice(0, 4);
    const selectedPost = postSelectionMode === 'specific'
        ? (posts.find(p => p.id === selectedPostId) || posts[0])
        : null;

    const commitKeywordsFromString = (raw: string) => {
        const parts = raw
            .split(/[,;\n/]+/)
            .map(s => s.trim())
            .filter(Boolean);
        if (parts.length === 0) return;
        setKeywords(prev => {
            const existingLower = new Set(prev.map(k => k.toLowerCase()));
            const next = [...prev];
            for (const p of parts) {
                if (!existingLower.has(p.toLowerCase())) {
                    next.push(p);
                    existingLower.add(p.toLowerCase());
                }
            }
            return next;
        });
        setKeywordInput('');
        setValidationError('');
    };

    const handleKeywordKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            commitKeywordsFromString(keywordInput);
        } else if (e.key === 'Backspace' && !keywordInput && keywords.length > 0) {
            setKeywords(prev => prev.slice(0, -1));
        }
    };

    const removeKeyword = (kw: string) => {
        setKeywords(prev => prev.filter(k => k !== kw));
    };

    const handleSubmit = () => {
        const finalKeywords = [...keywords];
        if (keywordInput.trim()) {
            const extras = keywordInput
                .split(/[,;\n/]+/)
                .map(s => s.trim())
                .filter(Boolean);
            for (const ex of extras) {
                if (!finalKeywords.some(k => k.toLowerCase() === ex.toLowerCase())) {
                    finalKeywords.push(ex);
                }
            }
        }

        if (keywordMode === 'specific' && finalKeywords.length === 0) {
            setValidationError('Adicione pelo menos uma palavra-chave ou selecione "Qualquer palavra".');
            keywordInputRef.current?.focus();
            return;
        }

        if (!message.trim()) {
            setValidationError('Escreva a mensagem que será enviada no Direct.');
            return;
        }

        const autoName = ruleName.trim() || (
            keywordMode === 'any'
                ? `Automação — Qualquer Comentário`
                : `Automação — ${finalKeywords[0].toUpperCase()}`
        );

        onSave({
            name: autoName,
            postSelectionMode,
            postId: postSelectionMode === 'all' ? 'all' : (selectedPost?.id || 'all'),
            keywordMode,
            keywords: keywordMode === 'any' ? ['*'] : finalKeywords,
            publicReplyEnabled,
            publicReply: publicReply.trim() || 'Acabei de te enviar no Direct! 🚀 Confere lá!',
            message: message.trim(),
            ctaEnabled,
            ctaText: ctaText.trim() || 'Acessar Link',
            ctaUrl: ctaUrl.trim()
        });
    };

    const renderedPreviewMessage = message
        .replace(/\{\{nome\}\}/gi, 'Cristiano')
        .replace(/\{\{link\}\}/gi, ctaUrl || 'https://bexly.com.br');

    const sampleKeyword = keywordMode === 'any'
        ? 'Adorei esse conteúdo! Pode me mandar?'
        : (keywords[0] || keywordInput.trim() || 'QUERO');

    return (
        <div
            style={{
                width: '100%',
                minHeight: 'calc(100vh - 116px)',
                borderRadius: '24px',
                backgroundColor: 'rgba(10, 14, 26, 0.86)',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                boxShadow: '0 28px 65px -16px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
                backdropFilter: 'blur(28px)',
                WebkitBackdropFilter: 'blur(28px)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
            }}
        >
            {/* ── TOP BUILDER BAR (Breadcrumb + Nome inline + Botão Ativar Automação) ── */}
            <div
                style={{
                    height: '64px',
                    padding: '0 24px',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                    backgroundColor: 'rgba(13, 18, 33, 0.9)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    flexWrap: 'wrap'
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{
                            background: 'none',
                            border: 'none',
                            padding: '4px 6px',
                            borderRadius: '8px',
                            color: '#94a3b8',
                            fontSize: '0.88rem',
                            fontWeight: 500,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            transition: 'color 0.15s ease'
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.color = '#ffffff'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.color = '#94a3b8'; }}
                    >
                        Automações
                    </button>
                    <ChevronRight size={15} color="#475569" />
                    <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#ffffff' }}>
                        Nova Automação
                    </span>

                    <div
                        style={{
                            marginLeft: '10px',
                            paddingLeft: '14px',
                            borderLeft: '1px solid rgba(255, 255, 255, 0.08)',
                            display: 'flex',
                            alignItems: 'center'
                        }}
                    >
                        <input
                            type="text"
                            value={ruleName}
                            onChange={(e) => setRuleName(e.target.value)}
                            placeholder="Nome da regra (opcional)"
                            style={{
                                background: 'rgba(255, 255, 255, 0.04)',
                                border: '1px solid rgba(255, 255, 255, 0.08)',
                                borderRadius: '9px',
                                padding: '6px 12px',
                                color: '#e2e8f0',
                                fontSize: '0.8rem',
                                width: '220px',
                                outline: 'none'
                            }}
                        />
                    </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{
                            padding: '8px 14px',
                            borderRadius: '10px',
                            backgroundColor: 'rgba(255, 255, 255, 0.04)',
                            border: '1px solid rgba(255, 255, 255, 0.09)',
                            color: '#cbd5e1',
                            fontSize: '0.82rem',
                            fontWeight: 500,
                            cursor: 'pointer'
                        }}
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '9px 18px',
                            borderRadius: '11px',
                            background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                            color: '#ffffff',
                            border: '1px solid rgba(147, 197, 253, 0.35)',
                            fontSize: '0.84rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            boxShadow: '0 6px 20px rgba(59, 130, 246, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
                            transition: 'transform 0.15s ease, box-shadow 0.15s ease'
                        }}
                    >
                        <Radio size={15} />
                        Ativar Automação
                    </button>
                </div>
            </div>

            {/* ── SPLIT BODY: LEFT DOTTED FLOW CANVAS + RIGHT IPHONE LIVE PREVIEW ── */}
            <div
                style={{
                    flex: 1,
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))',
                    minHeight: '680px'
                }}
            >
                {/* ─── COLUNA ESQUERDA: CANVAS PONTILHADO COM OS 3 CARDS CONECTADOS ─── */}
                <div
                    style={{
                        backgroundColor: 'rgba(5, 8, 17, 0.65)',
                        backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.17) 1px, transparent 1px)',
                        backgroundSize: '18px 18px',
                        borderRight: '1px solid rgba(255, 255, 255, 0.07)',
                        padding: '28px 24px 36px 24px',
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center'
                    }}
                >
                    <div
                        style={{
                            width: '100%',
                            maxWidth: '520px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center'
                        }}
                    >
                        {validationError && (
                            <div
                                style={{
                                    width: '100%',
                                    marginBottom: '14px',
                                    padding: '10px 14px',
                                    borderRadius: '12px',
                                    backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                    border: '1px solid rgba(239, 68, 68, 0.3)',
                                    color: '#fca5a5',
                                    fontSize: '0.8rem',
                                    fontWeight: 500
                                }}
                            >
                                {validationError}
                            </div>
                        )}

                        {/* ════════ STEP 1: QUANDO ALGUÉM COMENTAR EM... ════════ */}
                        <div
                            style={{
                                width: '100%',
                                borderRadius: '18px',
                                backgroundColor: 'rgba(13, 18, 34, 0.94)',
                                border: '1px solid rgba(255, 255, 255, 0.09)',
                                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.35)',
                                overflow: 'hidden'
                            }}
                        >
                            {/* Header */}
                            <div
                                style={{
                                    padding: '14px 18px',
                                    borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '10px'
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                                    <MessageCircle size={16} color="#94a3b8" />
                                    <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#f8fafc' }}>
                                        Quando alguém comentar em...
                                    </span>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPostSelectionMode(prev => prev === 'all' ? 'specific' : 'all');
                                            if (postSelectionMode === 'all' && posts.length > 0 && selectedPostId === 'all') {
                                                setSelectedPostId(posts[0].id);
                                            }
                                        }}
                                        style={{
                                            padding: '4px 10px',
                                            borderRadius: '8px',
                                            fontSize: '0.72rem',
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                            backgroundColor: postSelectionMode === 'all'
                                                ? 'rgba(59, 130, 246, 0.18)'
                                                : 'rgba(255, 255, 255, 0.05)',
                                            border: postSelectionMode === 'all'
                                                ? '1px solid rgba(59, 130, 246, 0.45)'
                                                : '1px solid rgba(255, 255, 255, 0.08)',
                                            color: postSelectionMode === 'all' ? '#93c5fd' : '#94a3b8'
                                        }}
                                    >
                                        {postSelectionMode === 'all' ? '⚡ Todos os posts' : 'Todos os posts'}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => refreshPosts()}
                                        disabled={postsLoading}
                                        title="Sincronizar publicações"
                                        style={{
                                            width: '28px',
                                            height: '28px',
                                            borderRadius: '8px',
                                            backgroundColor: 'rgba(255, 255, 255, 0.04)',
                                            border: '1px solid rgba(255, 255, 255, 0.08)',
                                            color: '#94a3b8',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        <RefreshCw size={13} className={postsLoading ? 'animate-spin' : ''} />
                                    </button>
                                </div>
                            </div>

                            {/* Body */}
                            <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <span style={{ fontSize: '0.78rem', fontWeight: 500, color: '#94a3b8' }}>
                                        {postSelectionMode === 'all'
                                            ? `Monitorando todos os posts e reels de @${username}`
                                            : 'Selecione um post'}
                                    </span>
                                    {posts.length > 0 && (
                                        <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                                            {posts.length} {posts.length === 1 ? 'post' : 'posts'}
                                        </span>
                                    )}
                                </div>

                                {/* Filtros extras quando "Mostrar todos os posts" está expandido */}
                                {showAllPosts && posts.length > 0 && (
                                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                        {[
                                            { key: 'all', label: `Todos (${posts.length})` },
                                            { key: 'feed', label: `Feed (${feedPosts.length})` },
                                            { key: 'reels', label: `Reels (${reelPosts.length})` },
                                            { key: 'stories', label: `Stories (${storyPosts.length})` }
                                        ].map(tab => (
                                            <button
                                                key={tab.key}
                                                type="button"
                                                onClick={() => setPostCategoryFilter(tab.key as any)}
                                                style={{
                                                    padding: '4px 10px',
                                                    borderRadius: '8px',
                                                    fontSize: '0.72rem',
                                                    fontWeight: 600,
                                                    border: 'none',
                                                    cursor: 'pointer',
                                                    backgroundColor: postCategoryFilter === tab.key
                                                        ? '#3b82f6'
                                                        : 'rgba(255, 255, 255, 0.05)',
                                                    color: postCategoryFilter === tab.key ? '#ffffff' : '#94a3b8'
                                                }}
                                            >
                                                {tab.label}
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {/* Grid de 4 thumbnails quadradas — idêntico à referência */}
                                {displayedPosts.length > 0 ? (
                                    <div
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                                            gap: '10px',
                                            maxHeight: showAllPosts ? '260px' : 'none',
                                            overflowY: showAllPosts ? 'auto' : 'visible',
                                            paddingRight: showAllPosts ? '4px' : '0'
                                        }}
                                    >
                                        {displayedPosts.map(p => {
                                            const isSelected = postSelectionMode === 'specific' && selectedPostId === p.id;
                                            const isStory = p.isStory || p.mediaType === 'STORY';
                                            const isReel = p.mediaType === 'VIDEO';
                                            return (
                                                <button
                                                    key={p.id}
                                                    type="button"
                                                    data-no-glass="true"
                                                    onClick={() => {
                                                        setPostSelectionMode('specific');
                                                        setSelectedPostId(p.id);
                                                    }}
                                                    style={{
                                                        position: 'relative',
                                                        aspectRatio: '1 / 1',
                                                        borderRadius: '12px',
                                                        overflow: 'hidden',
                                                        padding: 0,
                                                        border: isSelected
                                                            ? '2.5px solid #3b82f6'
                                                            : '1px solid rgba(255, 255, 255, 0.1)',
                                                        boxShadow: isSelected
                                                            ? '0 0 0 3px rgba(59, 130, 246, 0.25), 0 8px 18px rgba(0, 0, 0, 0.45)'
                                                            : 'none',
                                                        cursor: 'pointer',
                                                        backgroundColor: '#020617',
                                                        transition: 'transform 0.15s ease, border-color 0.15s ease'
                                                    }}
                                                >
                                                    <img
                                                        src={p.mediaUrl}
                                                        alt={p.caption || 'Post'}
                                                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                                    />
                                                    {(isStory || isReel) && (
                                                        <span
                                                            style={{
                                                                position: 'absolute',
                                                                bottom: '5px',
                                                                left: '5px',
                                                                padding: '1px 5px',
                                                                borderRadius: '4px',
                                                                fontSize: '0.58rem',
                                                                fontWeight: 700,
                                                                background: isStory
                                                                    ? 'linear-gradient(45deg, #f09433, #dc2743, #bc1888)'
                                                                    : 'rgba(2, 6, 23, 0.82)',
                                                                color: '#ffffff'
                                                            }}
                                                        >
                                                            {isStory ? 'Story' : 'Reel'}
                                                        </span>
                                                    )}
                                                    {isSelected && (
                                                        <span
                                                            style={{
                                                                position: 'absolute',
                                                                top: '5px',
                                                                right: '5px',
                                                                width: '18px',
                                                                height: '18px',
                                                                borderRadius: '50%',
                                                                backgroundColor: '#3b82f6',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                boxShadow: '0 2px 6px rgba(0,0,0,0.5)'
                                                            }}
                                                        >
                                                            <CheckCircle2 size={12} color="#ffffff" />
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div
                                        style={{
                                            padding: '16px',
                                            borderRadius: '12px',
                                            backgroundColor: 'rgba(59, 130, 246, 0.06)',
                                            border: '1px dashed rgba(59, 130, 246, 0.3)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '10px'
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                                            <div>
                                                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#ffffff' }}>
                                                    ⚡ Todos os Posts e Reels (Gatilho Global)
                                                </div>
                                                <div style={{ fontSize: '0.73rem', color: '#94a3b8', marginTop: '2px' }}>
                                                    Conecte sua conta oficial do Instagram para escolher um post específico do @{username}.
                                                </div>
                                            </div>
                                            <CheckCircle2 size={18} color="#3b82f6" style={{ flexShrink: 0 }} />
                                        </div>
                                        <div style={{ display: 'flex', gap: '8px' }}>
                                            <button
                                                type="button"
                                                onClick={() => refreshPosts()}
                                                disabled={postsLoading}
                                                style={{
                                                    padding: '6px 11px',
                                                    borderRadius: '8px',
                                                    backgroundColor: 'rgba(255, 255, 255, 0.06)',
                                                    border: '1px solid rgba(255, 255, 255, 0.1)',
                                                    color: '#e2e8f0',
                                                    fontSize: '0.74rem',
                                                    fontWeight: 500,
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                {postsLoading ? 'Sincronizando...' : 'Sincronizar posts'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={onReconnectInstagram}
                                                style={{
                                                    padding: '6px 11px',
                                                    borderRadius: '8px',
                                                    backgroundColor: 'rgba(59, 130, 246, 0.16)',
                                                    border: '1px solid rgba(59, 130, 246, 0.35)',
                                                    color: '#93c5fd',
                                                    fontSize: '0.74rem',
                                                    fontWeight: 600,
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                Conectar Instagram
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {posts.length > 0 && (
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '2px' }}>
                                        <button
                                            type="button"
                                            onClick={() => setShowAllPosts(prev => !prev)}
                                            style={{
                                                background: 'none',
                                                border: 'none',
                                                padding: 0,
                                                color: '#60a5fa',
                                                fontSize: '0.8rem',
                                                fontWeight: 600,
                                                cursor: 'pointer'
                                            }}
                                        >
                                            {showAllPosts ? 'Mostrar menos' : 'Mostrar todos os posts'}
                                        </button>

                                        {postSelectionMode === 'all' && (
                                            <span style={{ fontSize: '0.72rem', color: '#60a5fa', fontWeight: 500 }}>
                                                Gatilho global ativo
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Seta conectora 1 → 2 */}
                        <FlowConnectorArrow />

                        {/* ════════ STEP 2: E ESSE COMENTÁRIO TIVER... ════════ */}
                        <div
                            style={{
                                width: '100%',
                                borderRadius: '18px',
                                backgroundColor: 'rgba(13, 18, 34, 0.94)',
                                border: '1px solid rgba(255, 255, 255, 0.09)',
                                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.35)',
                                overflow: 'hidden'
                            }}
                        >
                            {/* Header */}
                            <div
                                style={{
                                    padding: '14px 18px',
                                    borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '9px'
                                }}
                            >
                                <ListFilter size={16} color="#94a3b8" />
                                <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#f8fafc' }}>
                                    E esse comentário tiver...
                                </span>
                            </div>

                            {/* Body: 2 Opções Radio (Palavra específica vs Qualquer palavra) */}
                            <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {/* Option 1: Palavra(s) específica(s) */}
                                <div
                                    onClick={() => {
                                        setKeywordMode('specific');
                                        setTimeout(() => keywordInputRef.current?.focus(), 30);
                                    }}
                                    style={{
                                        borderRadius: '13px',
                                        padding: '14px',
                                        border: keywordMode === 'specific'
                                            ? '1.5px solid #3b82f6'
                                            : '1px solid rgba(255, 255, 255, 0.08)',
                                        backgroundColor: keywordMode === 'specific'
                                            ? 'rgba(59, 130, 246, 0.06)'
                                            : 'rgba(255, 255, 255, 0.02)',
                                        cursor: 'pointer',
                                        transition: 'border-color 0.15s ease, background-color 0.15s ease'
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        {/* Radio indicator */}
                                        <span
                                            style={{
                                                width: '17px',
                                                height: '17px',
                                                borderRadius: '50%',
                                                border: keywordMode === 'specific' ? '5px solid #3b82f6' : '1.5px solid #475569',
                                                backgroundColor: keywordMode === 'specific' ? '#ffffff' : 'transparent',
                                                flexShrink: 0,
                                                boxSizing: 'border-box'
                                            }}
                                        />
                                        <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#f8fafc' }}>
                                            Uma palavra ou palavras específicas
                                        </span>
                                    </div>

                                    {keywordMode === 'specific' && (
                                        <div style={{ marginTop: '12px' }}>
                                            {/* Chip Input Box — igual "Location ×" */}
                                            <div
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    keywordInputRef.current?.focus();
                                                }}
                                                style={{
                                                    minHeight: '42px',
                                                    borderRadius: '10px',
                                                    backgroundColor: 'rgba(2, 6, 23, 0.85)',
                                                    border: '1px solid rgba(255, 255, 255, 0.1)',
                                                    padding: '6px 10px',
                                                    display: 'flex',
                                                    flexWrap: 'wrap',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    cursor: 'text'
                                                }}
                                            >
                                                {keywords.map(kw => (
                                                    <span
                                                        key={kw}
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '5px',
                                                            padding: '3px 9px',
                                                            borderRadius: '7px',
                                                            backgroundColor: 'rgba(59, 130, 246, 0.18)',
                                                            border: '1px solid rgba(59, 130, 246, 0.35)',
                                                            color: '#93c5fd',
                                                            fontSize: '0.78rem',
                                                            fontWeight: 600
                                                        }}
                                                    >
                                                        {kw}
                                                        <button
                                                            type="button"
                                                            data-no-glass="true"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                removeKeyword(kw);
                                                            }}
                                                            aria-label={`Remover ${kw}`}
                                                            style={{
                                                                background: 'none',
                                                                border: 'none',
                                                                padding: 0,
                                                                color: '#60a5fa',
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                cursor: 'pointer'
                                                            }}
                                                        >
                                                            <X size={12} strokeWidth={2.5} />
                                                        </button>
                                                    </span>
                                                ))}
                                                <input
                                                    ref={keywordInputRef}
                                                    type="text"
                                                    value={keywordInput}
                                                    onChange={(e) => setKeywordInput(e.target.value)}
                                                    onKeyDown={handleKeywordKeyDown}
                                                    onBlur={() => {
                                                        if (keywordInput.trim()) commitKeywordsFromString(keywordInput);
                                                    }}
                                                    placeholder={keywords.length === 0 ? 'Ex: QUERO, LINK, PREÇO...' : 'Adicionar palavra...'}
                                                    style={{
                                                        flex: 1,
                                                        minWidth: '110px',
                                                        background: 'transparent',
                                                        border: 'none',
                                                        outline: 'none',
                                                        color: '#f8fafc',
                                                        fontSize: '0.82rem',
                                                        padding: '2px 2px'
                                                    }}
                                                />
                                            </div>
                                            <p style={{ margin: '8px 0 0 0', fontSize: '0.74rem', color: '#94a3b8', lineHeight: 1.4 }}>
                                                Pressione Enter para adicionar uma palavra-chave, ou vírgula para adicionar várias.
                                            </p>
                                        </div>
                                    )}
                                </div>

                                {/* Option 2: Qualquer palavra */}
                                <div
                                    onClick={() => {
                                        setKeywordMode('any');
                                        setValidationError('');
                                    }}
                                    style={{
                                        borderRadius: '13px',
                                        padding: '13px 14px',
                                        border: keywordMode === 'any'
                                            ? '1.5px solid #3b82f6'
                                            : '1px solid rgba(255, 255, 255, 0.08)',
                                        backgroundColor: keywordMode === 'any'
                                            ? 'rgba(59, 130, 246, 0.06)'
                                            : 'rgba(255, 255, 255, 0.02)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '10px',
                                        cursor: 'pointer',
                                        transition: 'border-color 0.15s ease, background-color 0.15s ease'
                                    }}
                                >
                                    <span
                                        style={{
                                            width: '17px',
                                            height: '17px',
                                            borderRadius: '50%',
                                            border: keywordMode === 'any' ? '5px solid #3b82f6' : '1.5px solid #475569',
                                            backgroundColor: keywordMode === 'any' ? '#ffffff' : 'transparent',
                                            flexShrink: 0,
                                            boxSizing: 'border-box'
                                        }}
                                    />
                                    <span style={{ fontSize: '0.84rem', fontWeight: 500, color: keywordMode === 'any' ? '#f8fafc' : '#94a3b8' }}>
                                        Qualquer palavra
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Seta conectora 2 → 3 */}
                        <FlowConnectorArrow />

                        {/* ════════ STEP 3: ELES VÃO RECEBER... ════════ */}
                        <div
                            style={{
                                width: '100%',
                                borderRadius: '18px',
                                backgroundColor: 'rgba(13, 18, 34, 0.94)',
                                border: '1px solid rgba(255, 255, 255, 0.09)',
                                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.35)',
                                overflow: 'hidden'
                            }}
                        >
                            {/* Header */}
                            <div
                                style={{
                                    padding: '14px 18px',
                                    borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '9px'
                                }}
                            >
                                <Mail size={16} color="#94a3b8" />
                                <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#f8fafc' }}>
                                    Eles vão receber...
                                </span>
                            </div>

                            {/* Body */}
                            <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                    <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#e2e8f0' }}>
                                        Uma mensagem com link
                                    </span>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        {['{{nome}}', '{{link}}'].map(v => (
                                            <button
                                                key={v}
                                                type="button"
                                                onClick={() => setMessage(prev => `${prev}${prev.endsWith(' ') || prev.endsWith('\n') || !prev ? '' : ' '}${v}`)}
                                                style={{
                                                    padding: '2px 7px',
                                                    borderRadius: '6px',
                                                    backgroundColor: 'rgba(59, 130, 246, 0.12)',
                                                    border: '1px solid rgba(59, 130, 246, 0.25)',
                                                    color: '#60a5fa',
                                                    fontSize: '0.7rem',
                                                    fontFamily: 'monospace',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                {v}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <textarea
                                    value={message}
                                    onChange={(e) => {
                                        setMessage(e.target.value);
                                        setValidationError('');
                                    }}
                                    rows={4}
                                    placeholder="Digite a mensagem que será enviada automaticamente no Direct..."
                                    style={{
                                        width: '100%',
                                        backgroundColor: 'rgba(2, 6, 23, 0.85)',
                                        border: '1px solid rgba(255, 255, 255, 0.1)',
                                        borderRadius: '12px',
                                        padding: '12px 14px',
                                        color: '#f8fafc',
                                        fontSize: '0.84rem',
                                        lineHeight: 1.55,
                                        outline: 'none',
                                        resize: 'vertical'
                                    }}
                                />

                                {/* Link / Botão CTA (estilo "+ Add a link") */}
                                {ctaEnabled ? (
                                    <div
                                        style={{
                                            borderRadius: '12px',
                                            backgroundColor: 'rgba(2, 6, 23, 0.7)',
                                            border: '1px solid rgba(255, 255, 255, 0.09)',
                                            padding: '12px',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '10px'
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: 600, color: '#93c5fd' }}>
                                                <Link2 size={13} />
                                                Botão com Link no Direct
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setCtaEnabled(false)}
                                                style={{
                                                    background: 'none',
                                                    border: 'none',
                                                    color: '#64748b',
                                                    cursor: 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '4px',
                                                    fontSize: '0.72rem'
                                                }}
                                            >
                                                <Trash2 size={12} /> Remover
                                            </button>
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '8px' }}>
                                            <input
                                                type="text"
                                                value={ctaText}
                                                onChange={(e) => setCtaText(e.target.value)}
                                                placeholder="Texto do botão (ex: Acessar Link)"
                                                style={{
                                                    width: '100%',
                                                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                                                    border: '1px solid rgba(255, 255, 255, 0.09)',
                                                    borderRadius: '8px',
                                                    padding: '8px 10px',
                                                    color: '#ffffff',
                                                    fontSize: '0.8rem',
                                                    outline: 'none'
                                                }}
                                            />
                                            <input
                                                type="text"
                                                value={ctaUrl}
                                                onChange={(e) => setCtaUrl(e.target.value)}
                                                placeholder="https://seusite.com.br"
                                                style={{
                                                    width: '100%',
                                                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                                                    border: '1px solid rgba(255, 255, 255, 0.09)',
                                                    borderRadius: '8px',
                                                    padding: '8px 10px',
                                                    color: '#60a5fa',
                                                    fontFamily: 'monospace',
                                                    fontSize: '0.78rem',
                                                    outline: 'none'
                                                }}
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => setCtaEnabled(true)}
                                        style={{
                                            width: '100%',
                                            padding: '10px 14px',
                                            borderRadius: '10px',
                                            backgroundColor: 'rgba(255, 255, 255, 0.03)',
                                            border: '1px solid rgba(255, 255, 255, 0.12)',
                                            color: '#e2e8f0',
                                            fontSize: '0.82rem',
                                            fontWeight: 500,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        <Plus size={14} />
                                        Adicionar um link
                                    </button>
                                )}

                                {/* Resposta Pública no Comentário */}
                                <div
                                    style={{
                                        borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                                        paddingTop: '12px',
                                        marginTop: '2px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '8px'
                                    }}
                                >
                                    <label
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            cursor: 'pointer',
                                            fontSize: '0.78rem',
                                            color: '#cbd5e1',
                                            fontWeight: 500
                                        }}
                                    >
                                        <span>Responder também no comentário público</span>
                                        <input
                                            type="checkbox"
                                            checked={publicReplyEnabled}
                                            onChange={(e) => setPublicReplyEnabled(e.target.checked)}
                                            style={{ accentColor: '#3b82f6', width: '15px', height: '15px', cursor: 'pointer' }}
                                        />
                                    </label>

                                    {publicReplyEnabled && (
                                        <input
                                            type="text"
                                            value={publicReply}
                                            onChange={(e) => setPublicReply(e.target.value)}
                                            placeholder="Ex: Acabei de te enviar no Direct! 🚀 Confere lá!"
                                            style={{
                                                width: '100%',
                                                backgroundColor: 'rgba(2, 6, 23, 0.85)',
                                                border: '1px solid rgba(255, 255, 255, 0.09)',
                                                borderRadius: '10px',
                                                padding: '9px 12px',
                                                color: '#e2e8f0',
                                                fontSize: '0.8rem',
                                                outline: 'none'
                                            }}
                                        />
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ─── COLUNA DIREITA: LIVE IPHONE PREVIEW (POST | COMENTÁRIOS | DM) ─── */}
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '28px 24px 36px 24px',
                        background: 'radial-gradient(circle at 50% 42%, rgba(59, 130, 246, 0.08) 0%, transparent 62%)'
                    }}
                >
                    <span
                        style={{
                            fontSize: '0.82rem',
                            fontWeight: 500,
                            color: '#94a3b8',
                            marginBottom: '14px',
                            letterSpacing: '0.01em'
                        }}
                    >
                        Preview
                    </span>

                    {/* iPhone Frame */}
                    <div
                        style={{
                            width: '306px',
                            height: '592px',
                            borderRadius: '44px',
                            backgroundColor: '#000000',
                            border: '9px solid #161923',
                            boxShadow: '0 32px 70px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255, 255, 255, 0.12)',
                            overflow: 'hidden',
                            display: 'flex',
                            flexDirection: 'column',
                            position: 'relative',
                            color: '#ffffff',
                            fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", sans-serif'
                        }}
                    >
                        {/* iOS Status Bar */}
                        <div
                            style={{
                                height: '38px',
                                padding: '10px 22px 0 22px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                color: '#ffffff',
                                flexShrink: 0
                            }}
                        >
                            <span>9:41</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                {/* Signal */}
                                <svg width="14" height="10" viewBox="0 0 14 10" fill="#ffffff">
                                    <rect x="0" y="6" width="2.2" height="4" rx="0.6" />
                                    <rect x="3.5" y="4.2" width="2.2" height="5.8" rx="0.6" />
                                    <rect x="7" y="2.2" width="2.2" height="7.8" rx="0.6" />
                                    <rect x="10.5" y="0" width="2.2" height="10" rx="0.6" />
                                </svg>
                                {/* WiFi */}
                                <svg width="13" height="10" viewBox="0 0 16 12" fill="none">
                                    <path d="M8 9.6a1.2 1.2 0 100 2.4 1.2 1.2 0 000-2.4z" fill="#ffffff" />
                                    <path d="M4.6 7.5a5 5 0 016.8 0" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
                                    <path d="M1.8 4.6a9 9 0 0112.4 0" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
                                </svg>
                                {/* Battery */}
                                <svg width="20" height="10" viewBox="0 0 22 11" fill="none">
                                    <rect x="0.7" y="0.7" width="18" height="9.6" rx="2.5" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
                                    <rect x="2.4" y="2.4" width="14.6" height="6.2" rx="1.2" fill="#ffffff" />
                                    <rect x="19.8" y="3.5" width="1.6" height="4" rx="0.7" fill="rgba(255,255,255,0.65)" />
                                </svg>
                            </div>
                        </div>

                        {/* ── PREVIEW TAB: DM (Padrão, igual à 2ª foto) ── */}
                        {previewTab === 'dm' && (
                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                                {/* Instagram DM Top Bar */}
                                <div
                                    style={{
                                        padding: '10px 14px',
                                        borderBottom: '1px solid rgba(255, 255, 255, 0.09)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between'
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                        <ChevronLeft size={19} color="#ffffff" />
                                        {profilePic ? (
                                            <img
                                                src={profilePic}
                                                alt={username}
                                                referrerPolicy="no-referrer"
                                                onError={() => setProfilePicError(true)}
                                                style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover', border: '1px solid rgba(255,255,255,0.15)' }}
                                            />
                                        ) : (
                                            <div
                                                style={{
                                                    width: '28px',
                                                    height: '28px',
                                                    borderRadius: '50%',
                                                    background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    fontSize: '0.7rem',
                                                    fontWeight: 700
                                                }}
                                            >
                                                {username.slice(0, 2).toUpperCase()}
                                            </div>
                                        )}
                                        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {username}
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: '#e2e8f0' }}>
                                        <Phone size={15} />
                                        <Video size={17} />
                                    </div>
                                </div>

                                {/* DM Messages Body */}
                                <div
                                    style={{
                                        flex: 1,
                                        padding: '18px 14px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '14px',
                                        overflowY: 'auto'
                                    }}
                                >
                                    {/* Automated DM Card Bubble */}
                                    <div
                                        style={{
                                            alignSelf: 'flex-end',
                                            maxWidth: '86%',
                                            backgroundColor: '#262626',
                                            borderRadius: '18px',
                                            padding: '13px 13px 12px 13px',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '11px'
                                        }}
                                    >
                                        <div
                                            style={{
                                                fontSize: '0.75rem',
                                                lineHeight: 1.48,
                                                color: '#f5f5f5',
                                                whiteSpace: 'pre-wrap',
                                                wordBreak: 'break-word'
                                            }}
                                        >
                                            {renderedPreviewMessage || 'Sua mensagem automática aparecerá aqui...'}
                                        </div>

                                        {ctaEnabled && (
                                            <div
                                                style={{
                                                    width: '100%',
                                                    padding: '9px 10px',
                                                    borderRadius: '10px',
                                                    backgroundColor: '#3a3a3c',
                                                    color: '#ffffff',
                                                    fontSize: '0.75rem',
                                                    fontWeight: 600,
                                                    textAlign: 'center',
                                                    letterSpacing: '-0.01em'
                                                }}
                                            >
                                                {ctaText || 'Acessar Link'}
                                            </div>
                                        )}
                                    </div>

                                    {/* Lead Reply Bubble (roxo Instagram igual à 2ª foto) */}
                                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '7px', alignSelf: 'flex-start' }}>
                                        <div
                                            style={{
                                                width: '22px',
                                                height: '22px',
                                                borderRadius: '50%',
                                                background: 'linear-gradient(135deg, #0ea5e9, #6366f1)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontSize: '0.62rem',
                                                fontWeight: 700,
                                                flexShrink: 0
                                            }}
                                        >
                                            C
                                        </div>
                                        <div
                                            style={{
                                                padding: '8px 13px',
                                                borderRadius: '18px',
                                                background: 'linear-gradient(135deg, #6366f1 0%, #7c3aed 100%)',
                                                color: '#ffffff',
                                                fontSize: '0.74rem',
                                                fontWeight: 500
                                            }}
                                        >
                                            Muito obrigado! 🙌
                                        </div>
                                    </div>
                                </div>

                                {/* Home Indicator Bar */}
                                <div style={{ padding: '10px 0 8px 0', display: 'flex', justifyContent: 'center' }}>
                                    <div style={{ width: '98px', height: '4px', borderRadius: '999px', backgroundColor: 'rgba(255,255,255,0.28)' }} />
                                </div>
                            </div>
                        )}

                        {/* ── PREVIEW TAB: POST ── */}
                        {previewTab === 'post' && (
                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                                <div
                                    style={{
                                        padding: '10px 14px',
                                        borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between'
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <div
                                            style={{
                                                width: '26px',
                                                height: '26px',
                                                borderRadius: '50%',
                                                background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontSize: '0.66rem',
                                                fontWeight: 700,
                                                overflow: 'hidden'
                                            }}
                                        >
                                            {profilePic ? (
                                                <img
                                                    src={profilePic}
                                                    alt={username}
                                                    referrerPolicy="no-referrer"
                                                    onError={() => setProfilePicError(true)}
                                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                />
                                            ) : (
                                                username.slice(0, 2).toUpperCase()
                                            )}
                                        </div>
                                        <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>{username}</span>
                                    </div>
                                    <MoreHorizontal size={16} color="#94a3b8" />
                                </div>

                                {/* Post Visual */}
                                <div
                                    style={{
                                        width: '100%',
                                        aspectRatio: '1 / 1',
                                        backgroundColor: '#0f172a',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        overflow: 'hidden',
                                        position: 'relative'
                                    }}
                                >
                                    {selectedPost?.mediaUrl ? (
                                        <img
                                            src={selectedPost.mediaUrl}
                                            alt={selectedPost.caption}
                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                        />
                                    ) : (
                                        <div style={{ textAlign: 'center', padding: '20px', color: '#94a3b8' }}>
                                            <Sparkles size={28} color="#3b82f6" style={{ margin: '0 auto 10px auto' }} />
                                            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#ffffff' }}>
                                                Todos os Posts e Reels
                                            </div>
                                            <div style={{ fontSize: '0.72rem', marginTop: '4px' }}>
                                                Monitoramento global ativo em @{username}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Action Row */}
                                <div style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '13px', color: '#ffffff' }}>
                                        <Heart size={18} />
                                        <MessageCircle size={18} />
                                        <Send size={17} />
                                    </div>
                                    <Bookmark size={18} />
                                </div>

                                <div style={{ padding: '0 14px 12px 14px', fontSize: '0.73rem', lineHeight: 1.45, color: '#e2e8f0' }}>
                                    <strong style={{ marginRight: '6px' }}>{username}</strong>
                                    {selectedPost?.caption
                                        ? selectedPost.caption.slice(0, 110) + (selectedPost.caption.length > 110 ? '...' : '')
                                        : `Comente "${sampleKeyword}" abaixo para receber o link direto no seu Direct! 👇`}
                                </div>
                            </div>
                        )}

                        {/* ── PREVIEW TAB: COMENTÁRIOS ── */}
                        {previewTab === 'comments' && (
                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: '#121212' }}>
                                {/* Dimmed top strip */}
                                <div
                                    style={{
                                        height: '92px',
                                        backgroundColor: '#05070e',
                                        opacity: 0.45,
                                        overflow: 'hidden',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}
                                >
                                    {selectedPost?.mediaUrl ? (
                                        <img src={selectedPost.mediaUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    ) : (
                                        <span style={{ fontSize: '0.72rem', color: '#64748b' }}>@{username}</span>
                                    )}
                                </div>

                                {/* Comments Bottom Sheet */}
                                <div
                                    style={{
                                        flex: 1,
                                        backgroundColor: '#1c1c1e',
                                        borderTopLeftRadius: '18px',
                                        borderTopRightRadius: '18px',
                                        padding: '10px 14px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '14px'
                                    }}
                                >
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '10px' }}>
                                        <div style={{ width: '36px', height: '4px', borderRadius: '999px', backgroundColor: 'rgba(255,255,255,0.22)' }} />
                                        <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>Comentários</span>
                                    </div>

                                    {/* User Trigger Comment */}
                                    <div style={{ display: 'flex', gap: '9px', alignItems: 'flex-start' }}>
                                        <div
                                            style={{
                                                width: '28px',
                                                height: '28px',
                                                borderRadius: '50%',
                                                background: 'linear-gradient(135deg, #0ea5e9, #6366f1)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontSize: '0.68rem',
                                                fontWeight: 700,
                                                flexShrink: 0
                                            }}
                                        >
                                            C
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontSize: '0.73rem', fontWeight: 600 }}>
                                                cristiano <span style={{ color: '#8e8e93', fontWeight: 400, marginLeft: '4px' }}>agora</span>
                                            </div>
                                            <div style={{ fontSize: '0.76rem', color: '#f5f5f5', marginTop: '2px' }}>
                                                {sampleKeyword}
                                            </div>
                                            <div style={{ fontSize: '0.68rem', color: '#8e8e93', marginTop: '4px' }}>Responder</div>
                                        </div>
                                    </div>

                                    {/* Automated Public Reply */}
                                    {publicReplyEnabled && (
                                        <div style={{ display: 'flex', gap: '9px', alignItems: 'flex-start', paddingLeft: '36px' }}>
                                            <div
                                                style={{
                                                    width: '24px',
                                                    height: '24px',
                                                    borderRadius: '50%',
                                                    background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    fontSize: '0.62rem',
                                                    fontWeight: 700,
                                                    flexShrink: 0,
                                                    overflow: 'hidden'
                                                }}
                                            >
                                                {profilePic ? (
                                                    <img
                                                        src={profilePic}
                                                        alt={username}
                                                        referrerPolicy="no-referrer"
                                                        onError={() => setProfilePicError(true)}
                                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                    />
                                                ) : (
                                                    username.slice(0, 2).toUpperCase()
                                                )}
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontSize: '0.72rem', fontWeight: 600 }}>
                                                    {username} <span style={{ color: '#8e8e93', fontWeight: 400, marginLeft: '4px' }}>agora</span>
                                                </div>
                                                <div style={{ fontSize: '0.74rem', color: '#e2e8f0', marginTop: '2px', lineHeight: 1.4 }}>
                                                    <span style={{ color: '#60a5fa' }}>@cristiano</span>{' '}
                                                    {publicReply || 'Acabei de te enviar no Direct! 🚀 Confere lá!'}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* ── PREVIEW TAB: STORY (Resposta ao Story + DM Automática em tempo real) ── */}
                        {previewTab === 'story' && (() => {
                            const storyMedia = storyPosts[0]?.mediaUrl || selectedPost?.mediaUrl;
                            return (
                                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                                    {/* Instagram DM Top Bar */}
                                    <div
                                        style={{
                                            padding: '10px 14px',
                                            borderBottom: '1px solid rgba(255, 255, 255, 0.09)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between'
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                            <ChevronLeft size={19} color="#ffffff" />
                                            <div
                                                style={{
                                                    width: '28px',
                                                    height: '28px',
                                                    borderRadius: '50%',
                                                    background: 'linear-gradient(135deg, #0ea5e9, #6366f1)',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    fontSize: '0.72rem',
                                                    fontWeight: 700,
                                                    flexShrink: 0
                                                }}
                                            >
                                                C
                                            </div>
                                            <div style={{ minWidth: 0 }}>
                                                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#ffffff', lineHeight: 1.15 }}>
                                                    Cristiano
                                                </div>
                                                <div style={{ fontSize: '0.64rem', color: '#8e8e93' }}>
                                                    @cristiano
                                                </div>
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: '#e2e8f0' }}>
                                            <Phone size={15} />
                                            <Video size={17} />
                                        </div>
                                    </div>

                                    {/* Story Reply + Auto DM Thread */}
                                    <div
                                        style={{
                                            flex: 1,
                                            padding: '14px 14px',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '14px',
                                            overflowY: 'auto'
                                        }}
                                    >
                                        {/* Bloco 1: Cristiano respondendo ao Story com a palavra-chave */}
                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
                                            <span style={{ fontSize: '0.66rem', color: '#8e8e93', paddingLeft: '30px' }}>
                                                Respondeu ao seu story
                                            </span>

                                            {/* Miniatura vertical do Story com linha lateral padrão do Instagram */}
                                            <div style={{ display: 'flex', alignItems: 'stretch', gap: '8px', paddingLeft: '30px' }}>
                                                <div
                                                    style={{
                                                        width: '2.5px',
                                                        borderRadius: '999px',
                                                        backgroundColor: 'rgba(255, 255, 255, 0.22)'
                                                    }}
                                                />
                                                <div
                                                    style={{
                                                        width: '66px',
                                                        height: '108px',
                                                        borderRadius: '12px',
                                                        overflow: 'hidden',
                                                        position: 'relative',
                                                        border: '1px solid rgba(255, 255, 255, 0.14)',
                                                        background: 'linear-gradient(160deg, #0f172a 0%, #1e3a8a 55%, #020617 100%)',
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        justifyContent: 'space-between',
                                                        padding: '6px'
                                                    }}
                                                >
                                                    {storyMedia && (
                                                        <img
                                                            src={storyMedia}
                                                            alt="Story"
                                                            style={{
                                                                position: 'absolute',
                                                                inset: 0,
                                                                width: '100%',
                                                                height: '100%',
                                                                objectFit: 'cover'
                                                            }}
                                                        />
                                                    )}
                                                    <div
                                                        style={{
                                                            position: 'relative',
                                                            zIndex: 1,
                                                            height: '2px',
                                                            width: '100%',
                                                            borderRadius: '999px',
                                                            backgroundColor: 'rgba(255, 255, 255, 0.7)'
                                                        }}
                                                    />
                                                    <div
                                                        style={{
                                                            position: 'relative',
                                                            zIndex: 1,
                                                            fontSize: '0.56rem',
                                                            fontWeight: 600,
                                                            color: '#ffffff',
                                                            textShadow: '0 1px 4px rgba(0,0,0,0.85)',
                                                            overflow: 'hidden',
                                                            textOverflow: 'ellipsis',
                                                            whiteSpace: 'nowrap'
                                                        }}
                                                    >
                                                        @{username}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Balão com a palavra-chave enviada por Cristiano */}
                                            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '7px' }}>
                                                <div
                                                    style={{
                                                        width: '22px',
                                                        height: '22px',
                                                        borderRadius: '50%',
                                                        background: 'linear-gradient(135deg, #0ea5e9, #6366f1)',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        fontSize: '0.62rem',
                                                        fontWeight: 700,
                                                        flexShrink: 0
                                                    }}
                                                >
                                                    C
                                                </div>
                                                <div
                                                    style={{
                                                        padding: '8px 13px',
                                                        borderRadius: '18px',
                                                        backgroundColor: '#262626',
                                                        color: '#ffffff',
                                                        fontSize: '0.75rem',
                                                        fontWeight: 500,
                                                        maxWidth: '210px',
                                                        wordBreak: 'break-word'
                                                    }}
                                                >
                                                    {sampleKeyword}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Bloco 2: Mensagem automática enviada em resposta ao Story (em tempo real) */}
                                        <div
                                            style={{
                                                alignSelf: 'flex-end',
                                                maxWidth: '86%',
                                                background: 'linear-gradient(160deg, #1d4ed8 0%, #2563eb 100%)',
                                                borderRadius: '18px',
                                                padding: '12px 13px 11px 13px',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '10px',
                                                boxShadow: '0 6px 18px rgba(37, 99, 235, 0.25)'
                                            }}
                                        >
                                            <div
                                                style={{
                                                    fontSize: '0.74rem',
                                                    lineHeight: 1.46,
                                                    color: '#ffffff',
                                                    whiteSpace: 'pre-wrap',
                                                    wordBreak: 'break-word'
                                                }}
                                            >
                                                {renderedPreviewMessage || 'Sua mensagem automática aparecerá aqui...'}
                                            </div>

                                            {ctaEnabled && (
                                                <div
                                                    style={{
                                                        width: '100%',
                                                        padding: '8px 10px',
                                                        borderRadius: '10px',
                                                        backgroundColor: 'rgba(255, 255, 255, 0.18)',
                                                        border: '1px solid rgba(255, 255, 255, 0.25)',
                                                        color: '#ffffff',
                                                        fontSize: '0.74rem',
                                                        fontWeight: 600,
                                                        textAlign: 'center',
                                                        letterSpacing: '-0.01em'
                                                    }}
                                                >
                                                    {ctaText || 'Acessar Link'}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Home Indicator Bar */}
                                    <div style={{ padding: '10px 0 8px 0', display: 'flex', justifyContent: 'center' }}>
                                        <div style={{ width: '98px', height: '4px', borderRadius: '999px', backgroundColor: 'rgba(255,255,255,0.28)' }} />
                                    </div>
                                </div>
                            );
                        })()}
                    </div>

                    {/* ── SEGMENTED TAB SWITCHER: Post | Comentários | DM | Story ── */}
                    <div
                        style={{
                            marginTop: '18px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '2px',
                            padding: '4px',
                            borderRadius: '11px',
                            backgroundColor: 'rgba(255, 255, 255, 0.06)',
                            border: '1px solid rgba(255, 255, 255, 0.09)'
                        }}
                    >
                        {[
                            { id: 'post', label: 'Post' },
                            { id: 'comments', label: 'Comentários' },
                            { id: 'dm', label: 'DM' },
                            { id: 'story', label: 'Story' }
                        ].map(tab => {
                            const active = previewTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setPreviewTab(tab.id as any)}
                                    style={{
                                        padding: '6px 14px',
                                        borderRadius: '8px',
                                        border: 'none',
                                        fontSize: '0.78rem',
                                        fontWeight: active ? 600 : 500,
                                        backgroundColor: active ? 'rgba(255, 255, 255, 0.14)' : 'transparent',
                                        color: active ? '#ffffff' : '#94a3b8',
                                        boxShadow: active ? '0 2px 8px rgba(0, 0, 0, 0.35)' : 'none',
                                        cursor: 'pointer',
                                        transition: 'all 0.15s ease'
                                    }}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
};
