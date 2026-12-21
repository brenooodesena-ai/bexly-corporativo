import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Send,
    Sparkles,
    ArrowRight,
    Mail,
    CheckCircle2,
    Plus,
    Trash2,
    SlidersHorizontal,
    MessageSquare,
    Copy,
    Check,
    ExternalLink,
    Loader2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
    DEFAULT_SUPPORT_TOPICS,
    INTERNAL_ROUTES_OPTIONS,
    OFFICIAL_SUPPORT_EMAIL,
    loadCustomTraining,
    saveCustomTraining,
    resolveSupportQuery,
    type SupportTopic
} from '../lib/supportKnowledge';

interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    steps?: string[];
    actionLabel?: string;
    actionRoute?: string;
    showEmailComposer?: boolean;
    prefillSubject?: string;
    prefillMessage?: string;
}

const QUICK_PROMPTS = [
    'Como conectar meu Instagram?',
    'Como criar uma automação de Direct?',
    'Como filtrar datas no Dashboard?',
    'Diferença entre Basic, Pro e Black',
    'Estou com um problema no sistema'
];

export default function Support() {
    const navigate = useNavigate();
    const { user, dbUser, isAdmin, displayRole } = useAuth();

    const displayName =
        user?.user_metadata?.full_name ||
        dbUser?.name ||
        (isAdmin ? 'Breno Silva' : user?.email?.split('@')[0] || 'Cliente');
    const displayEmail = user?.email || '';
    const avatarUrl = user?.user_metadata?.avatar_url || user?.user_metadata?.picture;
    const initials =
        displayName
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map((p: string) => p[0]?.toUpperCase())
            .join('') || 'U';

    const [customTopics, setCustomTopics] = useState<SupportTopic[]>(() => loadCustomTraining());
    const [activeView, setActiveView] = useState<'chat' | 'train'>('chat');

    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            id: 'welcome',
            role: 'assistant',
            content:
                'Olá! Eu sou o Suporte IA da Bexly. Posso te explicar passo a passo como fazer qualquer configuração dentro do sistema e te levar direto até a tela certa.\n\nSe surgir algum erro ou dúvida mais complexa, também libero na hora o envio personalizado da sua mensagem direto para o e-mail oficial da Bexly. Como posso te ajudar agora?'
        }
    ]);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);

    // Inline email composer state keyed by message id
    const [emailDrafts, setEmailDrafts] = useState<Record<string, { subject: string; body: string }>>({});
    const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);
    const [sentEmailStatus, setSentEmailStatus] = useState<Record<string, { mode: 'api' | 'mailto'; copied?: boolean }>>({});

    // Admin training composer state
    const [trainTitle, setTrainTitle] = useState('');
    const [trainKeywords, setTrainKeywords] = useState('');
    const [trainAnswer, setTrainAnswer] = useState('');
    const [trainSteps, setTrainSteps] = useState('');
    const [trainRoute, setTrainRoute] = useState('');
    const [trainSavedNotice, setTrainSavedNotice] = useState(false);

    const chatEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isTyping]);

    const handleSendQuery = (rawText?: string) => {
        const text = (rawText ?? input).trim();
        if (!text || isTyping) return;

        const userMsg: ChatMessage = {
            id: `u_${Date.now()}`,
            role: 'user',
            content: text
        };

        setMessages(prev => [...prev, userMsg]);
        if (!rawText) setInput('');
        setIsTyping(true);

        window.setTimeout(() => {
            const resolution = resolveSupportQuery(text, customTopics);
            const assistantId = `a_${Date.now()}`;

            const assistantMsg: ChatMessage = {
                id: assistantId,
                role: 'assistant',
                content: resolution.answer,
                steps: resolution.steps,
                actionLabel: resolution.actionLabel,
                actionRoute: resolution.actionRoute,
                showEmailComposer: resolution.suggestEmailEscalation,
                prefillSubject: resolution.topic
                    ? `Suporte: ${resolution.topic.title}`
                    : 'Dúvida / Suporte no Sistema Bexly',
                prefillMessage: text
            };

            if (resolution.suggestEmailEscalation) {
                setEmailDrafts(prev => ({
                    ...prev,
                    [assistantId]: {
                        subject: assistantMsg.prefillSubject || 'Suporte Bexly',
                        body: text
                    }
                }));
            }

            setMessages(prev => [...prev, assistantMsg]);
            setIsTyping(false);
        }, 420);
    };

    const handleOpenManualEscalation = (msgId: string, lastUserPrompt?: string) => {
        setMessages(prev =>
            prev.map(m => (m.id === msgId ? { ...m, showEmailComposer: true } : m))
        );
        setEmailDrafts(prev => {
            if (prev[msgId]) return prev;
            return {
                ...prev,
                [msgId]: {
                    subject: 'Dúvida personalizada — Suporte Bexly',
                    body: lastUserPrompt || ''
                }
            };
        });
    };

    const handleSendOfficialEmail = async (msgId: string) => {
        const draft = emailDrafts[msgId];
        if (!draft || !draft.body.trim()) return;

        setSendingEmailId(msgId);
        const contextLines = messages
            .slice(-4)
            .map(m => `${m.role === 'user' ? 'Cliente' : 'Suporte IA'}: ${m.content}`)
            .join('\n');

        let deliveredViaApi = false;
        try {
            const resp = await fetch('/api/support/send-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userName: displayName,
                    userEmail: displayEmail,
                    planLabel: displayRole,
                    subject: draft.subject,
                    message: draft.body.trim(),
                    conversationContext: contextLines
                })
            });
            if (resp.ok) {
                const data = await resp.json();
                deliveredViaApi = Boolean(data?.deliveredViaApi);
            }
        } catch {
            deliveredViaApi = false;
        }

        if (!deliveredViaApi) {
            const fullEmailText = [
                `Olá equipe Bexly,`,
                ``,
                draft.body.trim(),
                ``,
                `---`,
                `Cliente: ${displayName}`,
                `E-mail: ${displayEmail || 'Não informado'}`,
                `Plano: ${displayRole}`
            ].join('\n');

            try {
                await navigator.clipboard?.writeText(fullEmailText);
            } catch {}

            const mailtoUrl = `mailto:${OFFICIAL_SUPPORT_EMAIL}?subject=${encodeURIComponent(
                `[Suporte Bexly] ${draft.subject || 'Atendimento'}`
            )}&body=${encodeURIComponent(fullEmailText)}`;
            window.open(mailtoUrl, '_blank');
        }

        setSendingEmailId(null);
        setSentEmailStatus(prev => ({
            ...prev,
            [msgId]: { mode: deliveredViaApi ? 'api' : 'mailto', copied: !deliveredViaApi }
        }));
    };

    const handleAddTrainingTopic = (e: React.FormEvent) => {
        e.preventDefault();
        if (!trainTitle.trim() || !trainKeywords.trim() || !trainAnswer.trim()) return;

        const routeOption = INTERNAL_ROUTES_OPTIONS.find(r => r.route === trainRoute);
        const newTopic: SupportTopic = {
            id: `custom_${Date.now()}`,
            title: trainTitle.trim(),
            keywords: trainKeywords
                .split(',')
                .map(k => k.trim())
                .filter(Boolean),
            answer: trainAnswer.trim(),
            steps: trainSteps
                .split('\n')
                .map(s => s.trim())
                .filter(Boolean),
            actionRoute: routeOption ? routeOption.route : undefined,
            actionLabel: routeOption ? `Ir para ${routeOption.label}` : undefined,
            isCustom: true
        };

        const updated = [newTopic, ...customTopics];
        setCustomTopics(updated);
        saveCustomTraining(updated);

        setTrainTitle('');
        setTrainKeywords('');
        setTrainAnswer('');
        setTrainSteps('');
        setTrainRoute('');
        setTrainSavedNotice(true);
        setTimeout(() => setTrainSavedNotice(false), 2600);
    };

    const handleDeleteCustomTopic = (id: string) => {
        const updated = customTopics.filter(t => t.id !== id);
        setCustomTopics(updated);
        saveCustomTraining(updated);
    };

    const findLastUserQuestionBefore = (idx: number): string => {
        for (let i = idx - 1; i >= 0; i--) {
            if (messages[i].role === 'user') return messages[i].content;
        }
        return '';
    };

    return (
        <div
            style={{
                maxWidth: '1160px',
                margin: '0 auto',
                display: 'flex',
                flexDirection: 'column',
                height: 'calc(100vh - 122px)',
                minHeight: '560px',
                gap: '18px',
                fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
            }}
        >
            {/* ── HEADER ── */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <h1
                            style={{
                                display: 'inline-block',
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
                            Suporte IA Bexly
                        </h1>
                        <span
                            style={{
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
                            }}
                        >
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10b981', boxShadow: '0 0 8px #10b981' }} />
                            Online 24h
                        </span>
                    </div>
                    <p style={{ color: 'rgba(226, 232, 240, 0.65)', fontSize: '0.85rem', margin: '5px 0 0 0' }}>
                        Tire dúvidas do sistema com passo a passo interativo ou envie sua mensagem direto para {OFFICIAL_SUPPORT_EMAIL}.
                    </p>
                </div>

                {/* Admin Training Mode Switcher */}
                {isAdmin && (
                    <div
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '4px',
                            borderRadius: '9999px',
                            background: 'rgba(13, 18, 30, 0.85)',
                            border: '1px solid rgba(147, 197, 253, 0.18)'
                        }}
                    >
                        <button
                            type="button"
                            data-no-glass="true"
                            onClick={() => setActiveView('chat')}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '7px 14px',
                                borderRadius: '9999px',
                                border: 'none',
                                background: activeView === 'chat' ? 'rgba(59, 130, 246, 0.26)' : 'transparent',
                                color: activeView === 'chat' ? '#ffffff' : 'rgba(203, 213, 225, 0.7)',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                cursor: 'pointer'
                            }}
                        >
                            <MessageSquare size={14} />
                            <span>Chat de Suporte</span>
                        </button>
                        <button
                            type="button"
                            data-no-glass="true"
                            onClick={() => setActiveView('train')}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '7px 14px',
                                borderRadius: '9999px',
                                border: 'none',
                                background: activeView === 'train' ? 'rgba(59, 130, 246, 0.26)' : 'transparent',
                                color: activeView === 'train' ? '#ffffff' : 'rgba(203, 213, 225, 0.7)',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                cursor: 'pointer'
                            }}
                        >
                            <SlidersHorizontal size={14} />
                            <span>Treinar IA ({customTopics.length})</span>
                        </button>
                    </div>
                )}
            </div>

            {activeView === 'chat' ? (
                <div
                    className="bexly-luminous-panel"
                    style={{
                        flex: 1,
                        minHeight: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden'
                    }}
                >
                    {/* Quick Question Pills */}
                    <div
                        style={{
                            position: 'relative',
                            zIndex: 2,
                            padding: '14px 20px',
                            borderBottom: '1px solid rgba(147, 197, 253, 0.10)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            overflowX: 'auto'
                        }}
                    >
                        <span style={{ fontSize: '0.72rem', color: 'rgba(148, 163, 184, 0.8)', whiteSpace: 'nowrap', marginRight: '4px' }}>
                            Sugestões rápidas:
                        </span>
                        {QUICK_PROMPTS.map(prompt => (
                            <button
                                key={prompt}
                                type="button"
                                data-no-glass="true"
                                onClick={() => handleSendQuery(prompt)}
                                style={{
                                    padding: '6px 12px',
                                    borderRadius: '9999px',
                                    background: 'rgba(147, 197, 253, 0.09)',
                                    border: '1px solid rgba(147, 197, 253, 0.18)',
                                    color: 'rgba(226, 232, 240, 0.88)',
                                    fontSize: '0.75rem',
                                    fontWeight: 500,
                                    whiteSpace: 'nowrap',
                                    cursor: 'pointer',
                                    transition: 'background 0.16s ease, border-color 0.16s ease, color 0.16s ease'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.background = 'rgba(59, 130, 246, 0.22)';
                                    e.currentTarget.style.borderColor = 'rgba(96, 165, 250, 0.42)';
                                    e.currentTarget.style.color = '#ffffff';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.background = 'rgba(147, 197, 253, 0.09)';
                                    e.currentTarget.style.borderColor = 'rgba(147, 197, 253, 0.18)';
                                    e.currentTarget.style.color = 'rgba(226, 232, 240, 0.88)';
                                }}
                            >
                                {prompt}
                            </button>
                        ))}
                    </div>

                    {/* Chat Messages Area */}
                    <div
                        style={{
                            position: 'relative',
                            zIndex: 2,
                            flex: 1,
                            overflowY: 'auto',
                            padding: '22px 24px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '20px'
                        }}
                    >
                        {messages.map((msg, idx) => {
                            const isAssistant = msg.role === 'assistant';
                            const draft = emailDrafts[msg.id];
                            const emailStatus = sentEmailStatus[msg.id];

                            return (
                                <motion.div
                                    key={msg.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.2 }}
                                    style={{
                                        display: 'flex',
                                        gap: '14px',
                                        flexDirection: isAssistant ? 'row' : 'row-reverse',
                                        alignItems: 'flex-start'
                                    }}
                                >
                                    {/* Avatar */}
                                    {isAssistant ? (
                                        <div
                                            style={{
                                                width: '38px',
                                                height: '38px',
                                                borderRadius: '12px',
                                                background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                                                border: '1px solid rgba(191, 219, 254, 0.35)',
                                                boxShadow: '0 6px 18px -4px rgba(37, 99, 235, 0.6)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                flexShrink: 0
                                            }}
                                        >
                                            <Sparkles size={18} color="#ffffff" />
                                        </div>
                                    ) : (
                                        <div
                                            style={{
                                                width: '38px',
                                                height: '38px',
                                                borderRadius: '50%',
                                                overflow: 'hidden',
                                                border: '1.5px solid rgba(255, 255, 255, 0.22)',
                                                background: 'rgba(37, 99, 235, 0.35)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontSize: '0.78rem',
                                                fontWeight: 700,
                                                color: '#ffffff',
                                                flexShrink: 0
                                            }}
                                        >
                                            {avatarUrl ? (
                                                <img src={avatarUrl} alt={displayName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                            ) : (
                                                initials
                                            )}
                                        </div>
                                    )}

                                    {/* Message Bubble */}
                                    <div
                                        style={{
                                            maxWidth: '76%',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '12px',
                                            padding: '15px 18px',
                                            borderRadius: '18px',
                                            borderTopLeftRadius: isAssistant ? '5px' : '18px',
                                            borderTopRightRadius: isAssistant ? '18px' : '5px',
                                            background: isAssistant
                                                ? 'rgba(13, 19, 34, 0.88)'
                                                : 'linear-gradient(135deg, rgba(37, 99, 235, 0.92) 0%, rgba(29, 78, 216, 0.95) 100%)',
                                            border: isAssistant
                                                ? '1px solid rgba(147, 197, 253, 0.16)'
                                                : '1px solid rgba(191, 219, 254, 0.35)',
                                            color: '#ffffff',
                                            fontSize: '0.88rem',
                                            lineHeight: 1.58,
                                            boxShadow: '0 10px 26px -10px rgba(0, 0, 0, 0.55)'
                                        }}
                                    >
                                        <div style={{ whiteSpace: 'pre-line' }}>{msg.content}</div>

                                        {/* Step-by-step instructions inside the Bexly platform */}
                                        {isAssistant && msg.steps && msg.steps.length > 0 && (
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: '8px',
                                                    padding: '12px 14px',
                                                    borderRadius: '14px',
                                                    background: 'rgba(255, 255, 255, 0.035)',
                                                    border: '1px solid rgba(147, 197, 253, 0.12)'
                                                }}
                                            >
                                                {msg.steps.map((step, sIdx) => (
                                                    <div key={sIdx} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                                                        <span
                                                            style={{
                                                                width: '20px',
                                                                height: '20px',
                                                                borderRadius: '50%',
                                                                background: 'rgba(59, 130, 246, 0.24)',
                                                                border: '1px solid rgba(96, 165, 250, 0.4)',
                                                                color: '#bfdbfe',
                                                                fontSize: '0.7rem',
                                                                fontWeight: 700,
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                flexShrink: 0,
                                                                marginTop: '2px'
                                                            }}
                                                        >
                                                            {sIdx + 1}
                                                        </span>
                                                        <span style={{ fontSize: '0.83rem', color: 'rgba(241, 245, 249, 0.92)' }}>{step}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* Direct navigation button + manual escalation link */}
                                        {isAssistant && msg.id !== 'welcome' && (
                                            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                                {msg.actionRoute && msg.actionLabel && (
                                                    <button
                                                        type="button"
                                                        data-no-glass="true"
                                                        onClick={() => navigate(msg.actionRoute!)}
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '7px',
                                                            padding: '8px 14px',
                                                            borderRadius: '11px',
                                                            background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                                                            border: '1px solid rgba(147, 197, 253, 0.42)',
                                                            color: '#ffffff',
                                                            fontSize: '0.78rem',
                                                            fontWeight: 600,
                                                            cursor: 'pointer'
                                                        }}
                                                    >
                                                        <span>{msg.actionLabel}</span>
                                                        <ArrowRight size={14} />
                                                    </button>
                                                )}

                                                {!msg.showEmailComposer && (
                                                    <button
                                                        type="button"
                                                        data-no-glass="true"
                                                        onClick={() => handleOpenManualEscalation(msg.id, findLastUserQuestionBefore(idx))}
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '6px',
                                                            padding: '8px 12px',
                                                            borderRadius: '11px',
                                                            background: 'rgba(255, 255, 255, 0.05)',
                                                            border: '1px solid rgba(255, 255, 255, 0.12)',
                                                            color: 'rgba(203, 213, 225, 0.85)',
                                                            fontSize: '0.76rem',
                                                            fontWeight: 500,
                                                            cursor: 'pointer'
                                                        }}
                                                    >
                                                        <Mail size={13} />
                                                        <span>Ainda precisa de ajuda? Enviar por e-mail</span>
                                                    </button>
                                                )}
                                            </div>
                                        )}

                                        {/* Embedded Personalized Email Escalation Composer */}
                                        {isAssistant && msg.showEmailComposer && (
                                            <div
                                                style={{
                                                    marginTop: '4px',
                                                    padding: '16px',
                                                    borderRadius: '16px',
                                                    background: 'rgba(6, 10, 20, 0.86)',
                                                    border: '1px solid rgba(96, 165, 250, 0.28)',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: '10px'
                                                }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        <Mail size={15} color="#60a5fa" />
                                                        <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#ffffff' }}>
                                                            Enviar dúvida para o e-mail oficial da Bexly
                                                        </span>
                                                    </div>
                                                    <span style={{ fontSize: '0.74rem', color: '#93c5fd', fontWeight: 500 }}>
                                                        {OFFICIAL_SUPPORT_EMAIL}
                                                    </span>
                                                </div>

                                                {emailStatus ? (
                                                    <div
                                                        style={{
                                                            padding: '14px',
                                                            borderRadius: '12px',
                                                            background: 'rgba(16, 185, 129, 0.12)',
                                                            border: '1px solid rgba(16, 185, 129, 0.3)',
                                                            display: 'flex',
                                                            flexDirection: 'column',
                                                            gap: '6px'
                                                        }}
                                                    >
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#34d399', fontWeight: 600, fontSize: '0.84rem' }}>
                                                            <CheckCircle2 size={16} />
                                                            <span>
                                                                {emailStatus.mode === 'api'
                                                                    ? `Mensagem enviada com sucesso para ${OFFICIAL_SUPPORT_EMAIL}!`
                                                                    : `Mensagem pronta e copiada! Complete o envio para ${OFFICIAL_SUPPORT_EMAIL} no seu app de e-mail.`}
                                                            </span>
                                                        </div>
                                                        <p style={{ margin: 0, fontSize: '0.75rem', color: 'rgba(226, 232, 240, 0.75)' }}>
                                                            Nossa equipe responderá diretamente no seu e-mail ({displayEmail || 'cadastrado na conta'}).
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <input
                                                            type="text"
                                                            value={draft?.subject ?? ''}
                                                            onChange={(e) =>
                                                                setEmailDrafts(prev => ({
                                                                    ...prev,
                                                                    [msg.id]: {
                                                                        subject: e.target.value,
                                                                        body: prev[msg.id]?.body ?? ''
                                                                    }
                                                                }))
                                                            }
                                                            placeholder="Assunto da dúvida ou problema"
                                                            style={{
                                                                width: '100%',
                                                                padding: '9px 12px',
                                                                borderRadius: '10px',
                                                                background: 'rgba(255, 255, 255, 0.04)',
                                                                border: '1px solid rgba(255, 255, 255, 0.12)',
                                                                color: '#ffffff',
                                                                fontSize: '0.8rem',
                                                                outline: 'none'
                                                            }}
                                                        />
                                                        <textarea
                                                            rows={3}
                                                            value={draft?.body ?? ''}
                                                            onChange={(e) =>
                                                                setEmailDrafts(prev => ({
                                                                    ...prev,
                                                                    [msg.id]: {
                                                                        subject: prev[msg.id]?.subject ?? 'Suporte Bexly',
                                                                        body: e.target.value
                                                                    }
                                                                }))
                                                            }
                                                            placeholder="Descreva sua dúvida ou o problema que está acontecendo..."
                                                            style={{
                                                                width: '100%',
                                                                padding: '10px 12px',
                                                                borderRadius: '10px',
                                                                background: 'rgba(255, 255, 255, 0.04)',
                                                                border: '1px solid rgba(255, 255, 255, 0.12)',
                                                                color: '#ffffff',
                                                                fontSize: '0.82rem',
                                                                resize: 'vertical',
                                                                outline: 'none',
                                                                fontFamily: 'inherit'
                                                            }}
                                                        />
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                            <button
                                                                type="button"
                                                                data-no-glass="true"
                                                                onClick={() => {
                                                                    navigator.clipboard?.writeText(OFFICIAL_SUPPORT_EMAIL);
                                                                    setSentEmailStatus(prev => ({ ...prev }));
                                                                }}
                                                                style={{
                                                                    display: 'inline-flex',
                                                                    alignItems: 'center',
                                                                    gap: '5px',
                                                                    padding: '6px 10px',
                                                                    borderRadius: '9px',
                                                                    background: 'rgba(255, 255, 255, 0.05)',
                                                                    border: '1px solid rgba(255, 255, 255, 0.10)',
                                                                    color: 'rgba(203, 213, 225, 0.78)',
                                                                    fontSize: '0.72rem',
                                                                    cursor: 'pointer'
                                                                }}
                                                            >
                                                                <Copy size={12} />
                                                                <span>Copiar e-mail oficial</span>
                                                            </button>

                                                            <button
                                                                type="button"
                                                                data-no-glass="true"
                                                                disabled={sendingEmailId === msg.id || !(draft?.body || '').trim()}
                                                                onClick={() => handleSendOfficialEmail(msg.id)}
                                                                style={{
                                                                    display: 'inline-flex',
                                                                    alignItems: 'center',
                                                                    gap: '7px',
                                                                    padding: '9px 16px',
                                                                    borderRadius: '11px',
                                                                    background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                                                                    border: '1px solid rgba(147, 197, 253, 0.45)',
                                                                    color: '#ffffff',
                                                                    fontSize: '0.78rem',
                                                                    fontWeight: 600,
                                                                    cursor:
                                                                        sendingEmailId === msg.id || !(draft?.body || '').trim()
                                                                            ? 'not-allowed'
                                                                            : 'pointer',
                                                                    opacity: !(draft?.body || '').trim() ? 0.55 : 1,
                                                                    boxShadow: '0 6px 18px -4px rgba(37, 99, 235, 0.55)'
                                                                }}
                                                            >
                                                                {sendingEmailId === msg.id ? (
                                                                    <Loader2 size={14} className="animate-spin" />
                                                                ) : (
                                                                    <ExternalLink size={14} />
                                                                )}
                                                                <span>
                                                                    {sendingEmailId === msg.id
                                                                        ? 'Enviando...'
                                                                        : `Enviar para ${OFFICIAL_SUPPORT_EMAIL}`}
                                                                </span>
                                                            </button>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </motion.div>
                            );
                        })}

                        {isTyping && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div
                                    style={{
                                        width: '38px',
                                        height: '38px',
                                        borderRadius: '12px',
                                        background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}
                                >
                                    <Sparkles size={18} color="#ffffff" />
                                </div>
                                <div
                                    style={{
                                        padding: '12px 16px',
                                        borderRadius: '16px',
                                        background: 'rgba(13, 19, 34, 0.88)',
                                        border: '1px solid rgba(147, 197, 253, 0.16)',
                                        color: 'rgba(203, 213, 225, 0.78)',
                                        fontSize: '0.82rem'
                                    }}
                                >
                                    Analisando sua dúvida no sistema Bexly...
                                </div>
                            </div>
                        )}

                        <div ref={chatEndRef} />
                    </div>

                    {/* Chat Input Bar */}
                    <div
                        style={{
                            position: 'relative',
                            zIndex: 2,
                            padding: '16px 20px 18px',
                            borderTop: '1px solid rgba(147, 197, 253, 0.12)',
                            background: 'rgba(5, 8, 17, 0.75)'
                        }}
                    >
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSendQuery()}
                                placeholder="Pergunte como fazer algo na Bexly ou relate um problema..."
                                style={{
                                    flex: 1,
                                    padding: '13px 16px',
                                    borderRadius: '14px',
                                    background: 'rgba(255, 255, 255, 0.04)',
                                    border: '1px solid rgba(147, 197, 253, 0.18)',
                                    color: '#ffffff',
                                    outline: 'none',
                                    fontSize: '0.86rem'
                                }}
                            />
                            <button
                                type="button"
                                data-no-glass="true"
                                onClick={() => handleSendQuery()}
                                disabled={!input.trim() || isTyping}
                                style={{
                                    height: '46px',
                                    padding: '0 20px',
                                    borderRadius: '14px',
                                    background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                                    border: '1px solid rgba(147, 197, 253, 0.42)',
                                    color: '#ffffff',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                    fontWeight: 600,
                                    fontSize: '0.84rem',
                                    cursor: input.trim() && !isTyping ? 'pointer' : 'not-allowed',
                                    opacity: input.trim() && !isTyping ? 1 : 0.5,
                                    boxShadow: '0 8px 22px -6px rgba(37, 99, 235, 0.65)'
                                }}
                            >
                                <Send size={16} />
                                <span>Enviar</span>
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                /* ── ADMIN AI TRAINING STUDIO (Visible only when isAdmin === true) ── */
                <div
                    style={{
                        flex: 1,
                        minHeight: 0,
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
                        gap: '18px',
                        overflowY: 'auto'
                    }}
                >
                    {/* Form: Add New Trained Response */}
                    <form
                        onSubmit={handleAddTrainingTopic}
                        className="bexly-luminous-panel"
                        style={{
                            padding: '22px 24px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '14px',
                            alignSelf: 'start'
                        }}
                    >
                        <div style={{ position: 'relative', zIndex: 2 }}>
                            <h2 style={{ fontSize: '1.02rem', fontWeight: 600, margin: 0, color: '#ffffff' }}>
                                Ensinar Nova Resposta ao Suporte IA
                            </h2>
                            <p style={{ fontSize: '0.78rem', color: 'rgba(203, 213, 225, 0.62)', margin: '4px 0 0 0' }}>
                                Adicione passo a passos personalizados para orientar os clientes dentro do sistema.
                            </p>
                        </div>

                        <AnimatePresence>
                            {trainSavedNotice && (
                                <motion.div
                                    initial={{ opacity: 0, y: -6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0 }}
                                    style={{
                                        position: 'relative',
                                        zIndex: 2,
                                        padding: '10px 12px',
                                        borderRadius: '12px',
                                        background: 'rgba(16, 185, 129, 0.14)',
                                        border: '1px solid rgba(16, 185, 129, 0.32)',
                                        color: '#34d399',
                                        fontSize: '0.8rem',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px'
                                    }}
                                >
                                    <Check size={15} />
                                    <span>Treinamento salvo! A IA de Suporte já responde com essa regra.</span>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        <div style={{ position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.76rem', color: 'rgba(226, 232, 240, 0.78)', marginBottom: '5px' }}>
                                    Assunto / Pergunta principal
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={trainTitle}
                                    onChange={(e) => setTrainTitle(e.target.value)}
                                    placeholder="Ex: Como ativar resposta nos Stories"
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        borderRadius: '11px',
                                        background: 'rgba(255, 255, 255, 0.04)',
                                        border: '1px solid rgba(147, 197, 253, 0.2)',
                                        color: '#ffffff',
                                        fontSize: '0.84rem',
                                        outline: 'none'
                                    }}
                                />
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.76rem', color: 'rgba(226, 232, 240, 0.78)', marginBottom: '5px' }}>
                                    Palavras-chave gatilho (separadas por vírgula)
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={trainKeywords}
                                    onChange={(e) => setTrainKeywords(e.target.value)}
                                    placeholder="Ex: story, stories, responder story, direct story"
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        borderRadius: '11px',
                                        background: 'rgba(255, 255, 255, 0.04)',
                                        border: '1px solid rgba(147, 197, 253, 0.2)',
                                        color: '#ffffff',
                                        fontSize: '0.84rem',
                                        outline: 'none'
                                    }}
                                />
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.76rem', color: 'rgba(226, 232, 240, 0.78)', marginBottom: '5px' }}>
                                    Resposta inicial da IA
                                </label>
                                <textarea
                                    required
                                    rows={2}
                                    value={trainAnswer}
                                    onChange={(e) => setTrainAnswer(e.target.value)}
                                    placeholder="Explique de forma clara e amigável..."
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        borderRadius: '11px',
                                        background: 'rgba(255, 255, 255, 0.04)',
                                        border: '1px solid rgba(147, 197, 253, 0.2)',
                                        color: '#ffffff',
                                        fontSize: '0.84rem',
                                        outline: 'none',
                                        fontFamily: 'inherit'
                                    }}
                                />
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.76rem', color: 'rgba(226, 232, 240, 0.78)', marginBottom: '5px' }}>
                                    Passo a passo (1 passo por linha)
                                </label>
                                <textarea
                                    rows={3}
                                    value={trainSteps}
                                    onChange={(e) => setTrainSteps(e.target.value)}
                                    placeholder={'Abra a aba Automação\nClique em Nova Automação\nSelecione o Story desejado'}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        borderRadius: '11px',
                                        background: 'rgba(255, 255, 255, 0.04)',
                                        border: '1px solid rgba(147, 197, 253, 0.2)',
                                        color: '#ffffff',
                                        fontSize: '0.84rem',
                                        outline: 'none',
                                        fontFamily: 'inherit'
                                    }}
                                />
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.76rem', color: 'rgba(226, 232, 240, 0.78)', marginBottom: '5px' }}>
                                    Página interna de redirecionamento (opcional)
                                </label>
                                <select
                                    value={trainRoute}
                                    onChange={(e) => setTrainRoute(e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        borderRadius: '11px',
                                        background: '#0b1222',
                                        border: '1px solid rgba(147, 197, 253, 0.2)',
                                        color: '#ffffff',
                                        fontSize: '0.84rem',
                                        outline: 'none'
                                    }}
                                >
                                    <option value="">Sem botão de página</option>
                                    {INTERNAL_ROUTES_OPTIONS.map(opt => (
                                        <option key={opt.route} value={opt.route}>
                                            {opt.label} ({opt.route})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <button
                                type="submit"
                                data-no-glass="true"
                                style={{
                                    marginTop: '4px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                    padding: '11px 18px',
                                    borderRadius: '12px',
                                    background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                                    border: '1px solid rgba(147, 197, 253, 0.45)',
                                    color: '#ffffff',
                                    fontSize: '0.84rem',
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                }}
                            >
                                <Plus size={16} />
                                <span>Adicionar ao Treinamento da IA</span>
                            </button>
                        </div>
                    </form>

                    {/* List of Custom + Built-in Knowledge Topics */}
                    <div
                        className="bexly-luminous-panel"
                        style={{
                            padding: '22px 24px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '14px',
                            maxHeight: '100%',
                            overflowY: 'auto'
                        }}
                    >
                        <div style={{ position: 'relative', zIndex: 2 }}>
                            <h3 style={{ fontSize: '0.96rem', fontWeight: 600, margin: 0, color: '#ffffff' }}>
                                Base Atual do Suporte IA ({customTopics.length + DEFAULT_SUPPORT_TOPICS.length} guias)
                            </h3>
                            <p style={{ fontSize: '0.76rem', color: 'rgba(203, 213, 225, 0.62)', margin: '4px 0 0 0' }}>
                                Suas respostas personalizadas têm prioridade sobre a base padrão do sistema.
                            </p>
                        </div>

                        <div style={{ position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {customTopics.map(topic => (
                                <div
                                    key={topic.id}
                                    style={{
                                        padding: '12px 14px',
                                        borderRadius: '14px',
                                        background: 'rgba(59, 130, 246, 0.12)',
                                        border: '1px solid rgba(96, 165, 250, 0.3)',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'flex-start',
                                        gap: '10px'
                                    }}
                                >
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#ffffff' }}>{topic.title}</div>
                                        <div style={{ fontSize: '0.72rem', color: '#93c5fd', marginTop: '3px' }}>
                                            Gatilhos: {topic.keywords.join(', ')}
                                        </div>
                                        <div style={{ fontSize: '0.76rem', color: 'rgba(226, 232, 240, 0.78)', marginTop: '6px' }}>
                                            {topic.answer}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        data-no-glass="true"
                                        onClick={() => handleDeleteCustomTopic(topic.id)}
                                        title="Remover treinamento"
                                        style={{
                                            padding: '6px',
                                            borderRadius: '8px',
                                            background: 'rgba(239, 68, 68, 0.14)',
                                            border: '1px solid rgba(239, 68, 68, 0.3)',
                                            color: '#fca5a5',
                                            cursor: 'pointer',
                                            flexShrink: 0
                                        }}
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            ))}

                            {DEFAULT_SUPPORT_TOPICS.map(topic => (
                                <div
                                    key={topic.id}
                                    style={{
                                        padding: '12px 14px',
                                        borderRadius: '14px',
                                        background: 'rgba(255, 255, 255, 0.03)',
                                        border: '1px solid rgba(255, 255, 255, 0.08)'
                                    }}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                        <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#ffffff' }}>{topic.title}</span>
                                        <span style={{ fontSize: '0.66rem', color: 'rgba(148, 163, 184, 0.8)' }}>Padrão Bexly</span>
                                    </div>
                                    <div style={{ fontSize: '0.72rem', color: 'rgba(148, 163, 184, 0.72)', marginTop: '3px' }}>
                                        {topic.steps.length} passos • {topic.actionRoute || 'Guia informativo'}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
