import { useState, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useNavigate, useLocation, Link } from 'react-router-dom';
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion';
import bexlyMark from '../assets/bexly-mark.png';
import bexlyWordmark from '../assets/bexly-wordmark.png';
import { useAuth } from '../context/AuthContext';
import { AvatarPickerModal } from '../components/AvatarPickerModal';
import {
    LayoutDashboard,
    Layout as LayoutIcon,
    GitMerge,
    Users,
    Target,
    MessageSquare,
    Megaphone,
    ShoppingCart,
    Settings,
    LogOut,
    Search,
    ShieldCheck,
    ChevronDown,
    Layers,
    Camera,
    Bell,
    Pencil,
    X,
    Copy,
    Check,
    Mail,
    Send
} from 'lucide-react';

const Support24Icon = ({ size = 18, strokeWidth = 1.8, style }: { size?: number; strokeWidth?: number; style?: React.CSSProperties }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={style}
    >
        <path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7l-4 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
        <path d="M7.8 9.2a1.4 1.4 0 0 1 2.5-.8c.4.6.1 1.4-.5 2l-2 2.1h2.8" />
        <path d="M15.2 8.5v4.2" />
        <path d="M13.2 8.5v2.4h2.8" />
    </svg>
);

const EXPANDED_W = 244;
const COLLAPSED_W = 68;
const GAP = 12;

const spring = { type: 'spring' as const, stiffness: 520, damping: 40, mass: 0.8 };

interface ItemProps {
    id: string;
    to?: string;
    icon: any;
    label: string;
    collapsed: boolean;
    hovered: string | null;
    setHovered: (id: string | null) => void;
    active: boolean;
    badge?: ReactNode;
    trailing?: ReactNode;
    onClick?: () => void;
}

const SidebarItem = ({ id, to, icon: Icon, label, collapsed, hovered, setHovered, active, badge, trailing, onClick }: ItemProps) => {
    const isHovered = hovered === id;

    const iconColor = active
        ? '#ffffff'
        : (isHovered ? '#ffffff' : 'rgba(255, 255, 255, 0.68)');
    const textColor = active
        ? '#ffffff'
        : (isHovered ? '#ffffff' : 'rgba(255, 255, 255, 0.68)');

    const liquidGlassSpring = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.72 };

    const content = (
        <>
            {/* Apple Liquid Glass Active Lens — desliza com física líquida ao selecionar a aba */}
            {active && (
                <motion.div
                    layoutId="bexly-liquid-glass-active"
                    transition={liquidGlassSpring}
                    className="liquid-glass-tab-active"
                />
            )}

            {/* Apple Liquid Glass Hover Lens — acompanha o cursor suavemente entre os ícones */}
            {isHovered && !active && (
                <motion.div
                    layoutId="bexly-liquid-glass-hover"
                    transition={{ type: 'spring', stiffness: 500, damping: 36, mass: 0.62 }}
                    className="liquid-glass-tab-hover"
                />
            )}

            <span
                style={{
                    position: 'relative',
                    zIndex: 2,
                    display: 'flex',
                    alignItems: 'center',
                    width: '100%',
                    height: '100%',
                    overflow: 'hidden'
                }}
            >
                {/* Slot fixo do ícone — perfeitamente centralizado no rail colapsado */}
                <div
                    style={{
                        width: '48px',
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                    }}
                >
                    <motion.div
                        animate={{
                            scale: isHovered ? 1.15 : (active ? 1.06 : 1),
                        }}
                        transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}
                    >
                        <Icon
                            size={18}
                            strokeWidth={active ? 2.2 : (isHovered ? 2.0 : 1.8)}
                            style={{
                                color: iconColor,
                                filter: active
                                    ? 'drop-shadow(0 0 10px rgba(255, 255, 255, 0.72)) drop-shadow(0 0 12px rgba(96, 165, 250, 0.65))'
                                    : (isHovered ? 'drop-shadow(0 0 8px rgba(255,255,255,0.55))' : 'none'),
                                transition: 'color 0.2s ease, filter 0.2s ease'
                            }}
                        />
                    </motion.div>
                </div>
                <AnimatePresence initial={false}>
                    {!collapsed && (
                        <motion.span
                            initial={{ opacity: 0, width: 0 }}
                            animate={{ opacity: 1, width: 'auto' }}
                            exit={{ opacity: 0, width: 0 }}
                            transition={{ duration: 0.18, ease: 'easeInOut' }}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flex: 1,
                                minWidth: 0,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                paddingRight: '12px'
                            }}
                        >
                            <span style={{
                                fontWeight: active ? 600 : 500,
                                fontSize: '0.84rem',
                                color: textColor,
                                textShadow: active ? '0 1px 10px rgba(255, 255, 255, 0.22)' : 'none',
                                transition: 'color 0.2s ease'
                            }}>
                                {label}
                            </span>
                            {badge && <span style={{ marginLeft: '6px' }}>{badge}</span>}
                            {trailing && <span style={{ marginLeft: 'auto', display: 'flex' }}>{trailing}</span>}
                        </motion.span>
                    )}
                </AnimatePresence>
            </span>
        </>
    );

    const style = {
        position: 'relative' as const,
        display: 'flex',
        alignItems: 'center',
        height: '40px',
        margin: '3px 0',
        borderRadius: '13px',
        background: 'transparent',
        textDecoration: 'none',
        color: 'inherit',
        cursor: 'pointer',
        userSelect: 'none' as const
    };

    if (to) {
        return (
            <NavLink
                to={to}
                onClick={onClick}
                onMouseEnter={() => setHovered(id)}
                style={style}
            >
                {content}
            </NavLink>
        );
    }

    return (
        <div
            onClick={onClick}
            onMouseEnter={() => setHovered(id)}
            style={style}
        >
            {content}
        </div>
    );
};

const SectionLabel = ({ children, collapsed }: { children: ReactNode; collapsed: boolean }) => (
    <div style={{
        fontSize: '0.62rem',
        fontWeight: 600,
        letterSpacing: '1.2px',
        textTransform: 'uppercase',
        color: 'rgba(255,255,255,0.4)',
        padding: collapsed ? '10px 0 4px 0' : '12px 10px 4px 10px',
        textAlign: collapsed ? 'center' : 'left',
        height: '14px',
        boxSizing: 'content-box'
    }}>
        {collapsed ? '•' : children}
    </div>
);

const DashboardLayout = ({ children }: { children: ReactNode }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, dbUser, isAdmin, displayRole, updateProfileName, signOut } = useAuth();

    const [isSidebarHovered, setIsSidebarHovered] = useState<boolean>(false);
    const [isSearchFocused, setIsSearchFocused] = useState<boolean>(false);
    const [hovered, setHovered] = useState<string | null>(null);
    const [builderOpen, setBuilderOpen] = useState<boolean>(true);
    const [search, setSearch] = useState('');
    const [topSearch, setTopSearch] = useState('');
    const [isTopSearchFocused, setIsTopSearchFocused] = useState<boolean>(false);
    const [isAvatarModalOpen, setIsAvatarModalOpen] = useState<boolean>(false);
    const [isNameModalOpen, setIsNameModalOpen] = useState<boolean>(false);
    const [editingName, setEditingName] = useState('');
    const [isSavingName, setIsSavingName] = useState(false);
    const [nameError, setNameError] = useState<string | null>(null);
    const [isProfileMenuOpen, setIsProfileMenuOpen] = useState<boolean>(false);
    const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);
    const [isSupportModalOpen, setIsSupportModalOpen] = useState<boolean>(false);
    const [supportMessage, setSupportMessage] = useState('');
    const [supportSent, setSupportSent] = useState(false);
    const [supportCopied, setSupportCopied] = useState(false);
    const searchRef = useRef<HTMLInputElement>(null);
    const topSearchRef = useRef<HTMLInputElement>(null);
    const topSearchBoxRef = useRef<HTMLDivElement>(null);
    const profileMenuRef = useRef<HTMLDivElement>(null);
    const notificationsRef = useRef<HTMLDivElement>(null);

    const isExpanded = isSidebarHovered || isSearchFocused || search.length > 0;
    const collapsed = !isExpanded;

    // Fecha menus do topo ao clicar fora ou pressionar Escape
    useEffect(() => {
        if (!isProfileMenuOpen && !isNotificationsOpen && !isTopSearchFocused) return;
        const onMouseDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (profileMenuRef.current && !profileMenuRef.current.contains(target)) {
                setIsProfileMenuOpen(false);
            }
            if (notificationsRef.current && !notificationsRef.current.contains(target)) {
                setIsNotificationsOpen(false);
            }
            if (topSearchBoxRef.current && !topSearchBoxRef.current.contains(target)) {
                setIsTopSearchFocused(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsProfileMenuOpen(false);
                setIsNotificationsOpen(false);
                setIsTopSearchFocused(false);
            }
        };
        document.addEventListener('mousedown', onMouseDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onMouseDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [isProfileMenuOpen, isNotificationsOpen, isTopSearchFocused]);

    // Atalho ⌘K / Ctrl+K para focar a barra de pesquisa no topo
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setIsTopSearchFocused(true);
                setTimeout(() => topSearchRef.current?.focus(), 30);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const displayName = user?.user_metadata?.full_name || dbUser?.name || (isAdmin ? 'Breno Silva' : user?.email?.split('@')[0] || 'Usuário');
    const displayEmail = user?.email || '';
    const avatarUrl = user?.user_metadata?.avatar_url || user?.user_metadata?.picture;
    const initials = displayName
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p: string) => p[0]?.toUpperCase())
        .join('') || (isAdmin ? 'BS' : 'US');

    const handleLogout = async () => {
        await signOut();
        navigate('/login');
    };

    const path = location.pathname;
    const isActive = (to: string) => path === to || path.startsWith(to + '/') || (to === '/dashboard' && (path === '/' || path === ''));
    const builderActive = isActive('/pages') || isActive('/funnels');

    const allItems = [
        { to: '/dashboard', label: 'Dashboard' },
        { to: '/leads', label: 'Leads' },
        { to: '/clients', label: 'Clientes' },
        { to: '/marketing', label: 'Automação' },
        { to: '/products', label: 'Produtos' },
        { to: '/pages', label: 'Minhas Páginas' },
        { to: '/funnels', label: 'Funis de Venda' },
        { to: '/ai-mentor', label: 'Mentor IA' },
        { to: '/settings', label: 'Configurações' }
    ];
    const results = search.trim()
        ? allItems.filter(i => i.label.toLowerCase().includes(search.trim().toLowerCase()))
        : [];
    const topResults = topSearch.trim()
        ? allItems.filter(i => i.label.toLowerCase().includes(topSearch.trim().toLowerCase()))
        : [];

    const handleOpenNameModal = () => {
        setEditingName(displayName);
        setNameError(null);
        setIsProfileMenuOpen(false);
        setIsNameModalOpen(true);
    };

    const handleSaveName = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const trimmed = editingName.trim();
        if (trimmed.length < 2) {
            setNameError('Digite um nome com pelo menos 2 caracteres.');
            return;
        }
        setIsSavingName(true);
        setNameError(null);
        const res = await updateProfileName(trimmed);
        setIsSavingName(false);
        if (!res.success) {
            setNameError('Não foi possível salvar o nome agora.');
            return;
        }
        setIsNameModalOpen(false);
    };

    const sidebarW = collapsed ? COLLAPSED_W : EXPANDED_W;
    const common = { collapsed, hovered, setHovered };

    return (
        <div
            className="bexly-dashboard-shell"
            style={{
                position: 'relative',
                display: 'flex',
                minHeight: '100vh',
                background: 'var(--background)',
                color: 'var(--text-primary)',
                overflowX: 'hidden'
            }}
        >
            {/* ── Sidebar flutuante em Apple Liquid Glass ── */}
            <motion.aside
                initial={false}
                animate={{ width: sidebarW }}
                transition={spring}
                onMouseEnter={() => setIsSidebarHovered(true)}
                onMouseLeave={() => {
                    setIsSidebarHovered(false);
                    setHovered(null);
                }}
                style={{
                    position: 'fixed',
                    top: GAP,
                    left: GAP,
                    bottom: GAP,
                    zIndex: 50,
                    display: 'flex',
                    flexDirection: 'column',
                    borderRadius: '24px',
                    background: 'linear-gradient(165deg, rgba(28, 34, 52, 0.64) 0%, rgba(16, 19, 30, 0.72) 55%, rgba(22, 27, 42, 0.66) 100%)',
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                    boxShadow: 'inset 0 1.25px 1px 0 rgba(255, 255, 255, 0.34), inset 0 -1px 1px 0 rgba(255, 255, 255, 0.08), 0 32px 68px -18px rgba(0, 0, 0, 0.82)',
                    backdropFilter: 'blur(42px) saturate(210%) contrast(106%)',
                    WebkitBackdropFilter: 'blur(42px) saturate(210%) contrast(106%)',
                    color: '#ffffff',
                    overflow: 'visible'
                }}
            >
                {/* Cabeçalho: logo transparente + workspace */}
                <Link to="/dashboard" style={{
                    display: 'flex',
                    alignItems: 'center',
                    height: '56px',
                    padding: '0 10px',
                    textDecoration: 'none',
                    color: '#fff',
                    overflow: 'hidden'
                }}>
                    <div style={{
                        width: '48px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                    }}>
                        <motion.div
                            whileHover={{ scale: 1.1, rotate: 2 }}
                            transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                            style={{
                                width: '32px',
                                height: '32px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}
                        >
                            <img
                                src={bexlyMark}
                                alt="Bexly"
                                style={{
                                    height: '30px',
                                    width: 'auto',
                                    objectFit: 'contain',
                                    display: 'block',
                                    filter: 'drop-shadow(0 4px 12px rgba(0, 102, 255, 0.45))'
                                }}
                            />
                        </motion.div>
                    </div>
                    <AnimatePresence initial={false}>
                        {!collapsed && (
                            <motion.div
                                initial={{ opacity: 0, width: 0 }}
                                animate={{ opacity: 1, width: 'auto' }}
                                exit={{ opacity: 0, width: 0 }}
                                transition={{ duration: 0.18, ease: 'easeInOut' }}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'flex-start',
                                    justifyContent: 'center',
                                    lineHeight: 1.2,
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    marginLeft: '6px'
                                }}
                            >
                                <img
                                    src={bexlyWordmark}
                                    alt="Bexly"
                                    style={{
                                        height: '18px',
                                        width: 'auto',
                                        objectFit: 'contain',
                                        display: 'block',
                                        transform: 'translateY(3px)'
                                    }}
                                />
                                <span style={{
                                    fontSize: '0.69rem',
                                    color: 'rgba(255, 255, 255, 0.55)',
                                    marginTop: '2px',
                                    textAlign: 'left'
                                }}>
                                    {displayRole}
                                </span>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </Link>

                {/* Busca */}
                <div style={{ padding: '4px 10px 6px 10px', position: 'relative' }}>
                    <div
                        onClick={() => { searchRef.current?.focus(); }}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            height: '38px',
                            borderRadius: '12px',
                            background: 'rgba(255,255,255,0.05)',
                            border: '1px solid rgba(255,255,255,0.08)',
                            cursor: collapsed ? 'pointer' : 'text',
                            overflow: 'hidden'
                        }}
                    >
                        <div style={{
                            width: '48px',
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                        }}>
                            <Search size={15} strokeWidth={1.9} style={{ color: 'rgba(255,255,255,0.6)' }} />
                        </div>
                        <AnimatePresence initial={false}>
                            {!collapsed && (
                                <motion.div
                                    initial={{ opacity: 0, width: 0 }}
                                    animate={{ opacity: 1, width: 'auto' }}
                                    exit={{ opacity: 0, width: 0 }}
                                    transition={{ duration: 0.18, ease: 'easeInOut' }}
                                    style={{
                                        flex: 1,
                                        display: 'flex',
                                        alignItems: 'center',
                                        overflow: 'hidden',
                                        paddingRight: '10px'
                                    }}
                                >
                                    <input
                                        ref={searchRef}
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        onFocus={() => setIsSearchFocused(true)}
                                        onBlur={() => setIsSearchFocused(false)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && results[0]) { navigate(results[0].to); setSearch(''); }
                                            if (e.key === 'Escape') setSearch('');
                                        }}
                                        placeholder="Buscar páginas"
                                        style={{ flex: 1, minWidth: 0, background: 'none', border: 'none', outline: 'none', color: '#fff', fontSize: '0.82rem' }}
                                    />
                                    <span style={{
                                        fontSize: '0.64rem',
                                        color: 'rgba(255,255,255,0.55)',
                                        padding: '1px 5px',
                                        borderRadius: '6px',
                                        border: '1px solid rgba(255,255,255,0.12)',
                                        background: 'rgba(255,255,255,0.04)',
                                        whiteSpace: 'nowrap'
                                    }}>⌘K</span>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    <AnimatePresence>
                        {results.length > 0 && !collapsed && (
                            <motion.div
                                initial={{ opacity: 0, y: -4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                transition={{ duration: 0.15 }}
                                style={{
                                    position: 'absolute',
                                    left: '10px',
                                    right: '10px',
                                    top: '48px',
                                    background: 'rgba(20, 24, 34, 0.98)',
                                    border: '1px solid rgba(255,255,255,0.1)',
                                    borderRadius: '12px',
                                    padding: '5px',
                                    zIndex: 10,
                                    boxShadow: '0 20px 40px -10px rgba(0,0,0,0.7)'
                                }}
                            >
                                {results.map(r => (
                                    <div
                                        key={r.to}
                                        onMouseDown={() => { navigate(r.to); setSearch(''); }}
                                        style={{ padding: '8px 10px', borderRadius: '8px', fontSize: '0.82rem', color: 'rgba(255,255,255,0.85)', cursor: 'pointer' }}
                                        onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; }}
                                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                                    >
                                        {r.label}
                                    </div>
                                ))}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Navegação principal + rodapé fixo (Configurações & Suporte) */}
                <LayoutGroup>
                    <div
                        onMouseLeave={() => setHovered(null)}
                        style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}
                    >
                        <nav
                            style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '0 10px' }}
                            className="bexly-sidebar-nav"
                        >
                            <SectionLabel collapsed={collapsed}>Principal</SectionLabel>
                            <SidebarItem id="dashboard" to="/dashboard" icon={LayoutDashboard} label="Dashboard" active={isActive('/dashboard')} {...common} />
                            <SidebarItem id="leads" to="/leads" icon={Target} label="Leads" active={isActive('/leads')} {...common} />
                            <SidebarItem id="clients" to="/clients" icon={Users} label="Clientes" active={isActive('/clients')} {...common} />
                            <SidebarItem id="products" to="/products" icon={ShoppingCart} label="Produtos" active={isActive('/products')} {...common} />

                            <SectionLabel collapsed={collapsed}>Workspace</SectionLabel>
                            <SidebarItem
                                id="marketing"
                                to="/marketing"
                                icon={Megaphone}
                                label="Automação"
                                active={isActive('/marketing')}
                                {...common}
                            />
                            <SidebarItem
                                id="ai"
                                to="/ai-mentor"
                                icon={MessageSquare}
                                label="Mentor IA"
                                active={isActive('/ai-mentor')}
                                {...common}
                            />

                            {/* Construtor com submenu em árvore */}
                            <SidebarItem
                                id="builder"
                                icon={Layers}
                                label="Construtor"
                                active={collapsed && builderActive}
                                onClick={() => setBuilderOpen(o => !o)}
                                trailing={
                                    <motion.span animate={{ rotate: builderOpen ? 180 : 0 }} transition={spring} style={{ display: 'flex', color: 'rgba(255,255,255,0.55)' }}>
                                        <ChevronDown size={15} />
                                    </motion.span>
                                }
                                {...common}
                            />
                            <AnimatePresence initial={false}>
                                {builderOpen && !collapsed && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: 'auto', opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                                        style={{ overflow: 'hidden', position: 'relative', marginLeft: '16px' }}
                                    >
                                        {/* Linha vertical da árvore */}
                                        <div style={{ position: 'absolute', left: 0, top: 0, bottom: '18px', width: '1px', background: 'rgba(255,255,255,0.14)' }} />
                                        {[
                                            { id: 'pages', to: '/pages', label: 'Minhas Páginas', color: '#22c55e', icon: LayoutIcon },
                                            { id: 'funnels', to: '/funnels', label: 'Funis de Venda', color: '#f97316', icon: GitMerge }
                                        ].map(sub => {
                                            const subActive = isActive(sub.to);
                                            const subHovered = hovered === sub.id;
                                            return (
                                                <div key={sub.id} style={{ position: 'relative', paddingLeft: '12px' }}>
                                                    <div style={{ position: 'absolute', left: 0, top: '18px', width: '10px', height: '1px', background: 'rgba(255,255,255,0.14)' }} />
                                                    <NavLink
                                                        to={sub.to}
                                                        onMouseEnter={() => setHovered(sub.id)}
                                                        style={{
                                                            position: 'relative',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            gap: '8px',
                                                            height: '34px',
                                                            padding: '0 10px',
                                                            marginBottom: '2px',
                                                            borderRadius: '11px',
                                                            textDecoration: 'none',
                                                            fontSize: '0.82rem',
                                                            fontWeight: subActive ? 600 : 500,
                                                            color: subActive ? '#fff' : 'rgba(255,255,255,0.75)'
                                                        }}
                                                    >
                                                        {subActive && (
                                                            <motion.div
                                                                layoutId="bexly-liquid-glass-active"
                                                                transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.72 }}
                                                                className="liquid-glass-tab-active"
                                                                style={{ borderRadius: '11px' }}
                                                            />
                                                        )}
                                                        {subHovered && !subActive && (
                                                            <motion.div
                                                                layoutId="bexly-liquid-glass-hover"
                                                                transition={{ type: 'spring', stiffness: 500, damping: 36, mass: 0.62 }}
                                                                className="liquid-glass-tab-hover"
                                                                style={{ borderRadius: '11px' }}
                                                            />
                                                        )}
                                                        <motion.div
                                                            animate={{ scale: subHovered ? 1.3 : 1 }}
                                                            transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                                                            style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center' }}
                                                        >
                                                            <span style={{
                                                                width: '7px',
                                                                height: '7px',
                                                                borderRadius: '2.5px',
                                                                background: sub.color,
                                                                flexShrink: 0,
                                                                boxShadow: subHovered ? `0 0 10px ${sub.color}` : 'none',
                                                                transition: 'box-shadow 0.2s ease'
                                                            }} />
                                                        </motion.div>
                                                        <motion.span
                                                            animate={{
                                                                scale: subHovered ? 1.04 : 1,
                                                                x: subHovered ? 2 : 0
                                                            }}
                                                            transition={{ type: 'spring', stiffness: 450, damping: 25 }}
                                                            style={{
                                                                position: 'relative',
                                                                zIndex: 2,
                                                                whiteSpace: 'nowrap',
                                                                color: subActive || subHovered ? '#ffffff' : 'rgba(255,255,255,0.75)'
                                                            }}
                                                        >
                                                            {sub.label}
                                                        </motion.span>
                                                    </NavLink>
                                                </div>
                                            );
                                        })}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </nav>

                        {/* Configurações & Suporte fixados na parte inferior da aba (como na referência) */}
                        <div style={{ padding: '6px 10px 14px 10px', flexShrink: 0 }}>
                            <SidebarItem id="settings" to="/settings" icon={Settings} label="Configurações" active={isActive('/settings')} {...common} />
                            <SidebarItem
                                id="support"
                                icon={Support24Icon}
                                label="Suporte"
                                active={isSupportModalOpen}
                                onClick={() => {
                                    setSupportSent(false);
                                    setIsSupportModalOpen(true);
                                }}
                                {...common}
                            />
                        </div>
                    </div>
                </LayoutGroup>
            </motion.aside>

            {/* Modal de Troca de Avatar */}
            <AvatarPickerModal isOpen={isAvatarModalOpen} onClose={() => setIsAvatarModalOpen(false)} />

            {/* Modal de Alterar Nome de Perfil */}
            {typeof document !== 'undefined' &&
                createPortal(
                    <AnimatePresence>
                        {isNameModalOpen && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.18 }}
                                onMouseDown={(e) => {
                                    if (e.target === e.currentTarget && !isSavingName) setIsNameModalOpen(false);
                                }}
                                style={{
                                    position: 'fixed',
                                    inset: 0,
                                    backgroundColor: 'rgba(2, 6, 18, 0.78)',
                                    backdropFilter: 'blur(14px)',
                                    WebkitBackdropFilter: 'blur(14px)',
                                    zIndex: 9999,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: '20px',
                                    fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
                                }}
                            >
                                <motion.form
                                    onSubmit={handleSaveName}
                                    initial={{ opacity: 0, scale: 0.95, y: 14 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95, y: 14 }}
                                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                    style={{
                                        width: '100%',
                                        maxWidth: '430px',
                                        borderRadius: '24px',
                                        backgroundColor: '#090d18',
                                        backgroundImage:
                                            'radial-gradient(ellipse 80% 35% at 50% 0%, rgba(59, 130, 246, 0.22) 0%, rgba(37, 99, 235, 0.06) 55%, transparent 100%)',
                                        border: '1px solid rgba(147, 197, 253, 0.18)',
                                        boxShadow: '0 32px 80px -16px rgba(0, 0, 0, 0.92), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
                                        color: '#ffffff',
                                        overflow: 'hidden'
                                    }}
                                >
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '22px 24px 18px 24px',
                                            borderBottom: '1px solid rgba(255, 255, 255, 0.07)'
                                        }}
                                    >
                                        <div>
                                            <h2 style={{ fontSize: '1.1rem', fontWeight: 600, margin: 0, color: '#ffffff', letterSpacing: '-0.02em' }}>
                                                Alterar nome de perfil
                                            </h2>
                                            <p style={{ fontSize: '0.8rem', color: 'rgba(203, 213, 225, 0.64)', margin: '4px 0 0 0' }}>
                                                Como você gostaria de ser chamado na Bexly?
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            data-no-glass="true"
                                            onClick={() => !isSavingName && setIsNameModalOpen(false)}
                                            aria-label="Fechar"
                                            style={{
                                                width: '32px',
                                                height: '32px',
                                                borderRadius: '50%',
                                                background: 'rgba(255, 255, 255, 0.06)',
                                                border: '1px solid rgba(255, 255, 255, 0.1)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: 'rgba(255, 255, 255, 0.72)',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            <X size={15} />
                                        </button>
                                    </div>

                                    <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                        <label
                                            htmlFor="bexly-profile-name-input"
                                            style={{ fontSize: '0.78rem', fontWeight: 500, color: 'rgba(226, 232, 240, 0.78)' }}
                                        >
                                            Nome completo ou apelido
                                        </label>
                                        <input
                                            id="bexly-profile-name-input"
                                            type="text"
                                            autoFocus
                                            maxLength={48}
                                            value={editingName}
                                            onChange={(e) => {
                                                setEditingName(e.target.value);
                                                if (nameError) setNameError(null);
                                            }}
                                            placeholder="Ex: Breno Silva"
                                            style={{
                                                width: '100%',
                                                padding: '12px 14px',
                                                borderRadius: '12px',
                                                background: 'rgba(255, 255, 255, 0.04)',
                                                border: '1px solid rgba(147, 197, 253, 0.22)',
                                                color: '#ffffff',
                                                fontSize: '0.9rem',
                                                outline: 'none'
                                            }}
                                        />
                                        {nameError && (
                                            <span style={{ fontSize: '0.76rem', color: '#fca5a5' }}>{nameError}</span>
                                        )}
                                    </div>

                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'flex-end',
                                            gap: '10px',
                                            padding: '16px 24px 20px 24px',
                                            borderTop: '1px solid rgba(255, 255, 255, 0.07)',
                                            background: 'rgba(255, 255, 255, 0.015)'
                                        }}
                                    >
                                        <button
                                            type="button"
                                            data-no-glass="true"
                                            disabled={isSavingName}
                                            onClick={() => setIsNameModalOpen(false)}
                                            style={{
                                                padding: '9px 16px',
                                                background: 'rgba(255, 255, 255, 0.06)',
                                                border: '1px solid rgba(255, 255, 255, 0.1)',
                                                borderRadius: '12px',
                                                color: 'rgba(226, 232, 240, 0.9)',
                                                fontSize: '0.82rem',
                                                fontWeight: 500,
                                                cursor: 'pointer'
                                            }}
                                        >
                                            Cancelar
                                        </button>
                                        <button
                                            type="submit"
                                            data-no-glass="true"
                                            disabled={isSavingName}
                                            style={{
                                                padding: '9px 20px',
                                                background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                                                border: '1px solid rgba(147, 197, 253, 0.45)',
                                                borderRadius: '12px',
                                                color: '#ffffff',
                                                fontSize: '0.82rem',
                                                fontWeight: 600,
                                                cursor: isSavingName ? 'not-allowed' : 'pointer',
                                                boxShadow: '0 8px 22px -6px rgba(37, 99, 235, 0.65)'
                                            }}
                                        >
                                            {isSavingName ? 'Salvando...' : 'Salvar Nome'}
                                        </button>
                                    </div>
                                </motion.form>
                            </motion.div>
                        )}
                    </AnimatePresence>,
                    document.body
                )}

            {/* Modal de Suporte Bexly */}
            {typeof document !== 'undefined' &&
                createPortal(
                    <AnimatePresence>
                        {isSupportModalOpen && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.18 }}
                                onMouseDown={(e) => {
                                    if (e.target === e.currentTarget) setIsSupportModalOpen(false);
                                }}
                                style={{
                                    position: 'fixed',
                                    inset: 0,
                                    backgroundColor: 'rgba(2, 6, 18, 0.78)',
                                    backdropFilter: 'blur(14px)',
                                    WebkitBackdropFilter: 'blur(14px)',
                                    zIndex: 9999,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: '20px',
                                    fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
                                }}
                            >
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.95, y: 14 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95, y: 14 }}
                                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                    style={{
                                        width: '100%',
                                        maxWidth: '470px',
                                        borderRadius: '24px',
                                        backgroundColor: '#090d18',
                                        backgroundImage:
                                            'radial-gradient(ellipse 80% 35% at 50% 0%, rgba(59, 130, 246, 0.22) 0%, rgba(37, 99, 235, 0.06) 55%, transparent 100%)',
                                        border: '1px solid rgba(147, 197, 253, 0.18)',
                                        boxShadow: '0 32px 80px -16px rgba(0, 0, 0, 0.92), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
                                        color: '#ffffff',
                                        overflow: 'hidden'
                                    }}
                                >
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '22px 24px 18px 24px',
                                            borderBottom: '1px solid rgba(255, 255, 255, 0.07)'
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            <div
                                                style={{
                                                    width: '38px',
                                                    height: '38px',
                                                    borderRadius: '12px',
                                                    background: 'rgba(59, 130, 246, 0.16)',
                                                    border: '1px solid rgba(96, 165, 250, 0.3)',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    color: '#93c5fd'
                                                }}
                                            >
                                                <Support24Icon size={19} />
                                            </div>
                                            <div>
                                                <h2 style={{ fontSize: '1.08rem', fontWeight: 600, margin: 0, color: '#ffffff', letterSpacing: '-0.02em' }}>
                                                    Suporte Bexly 24h
                                                </h2>
                                                <p style={{ fontSize: '0.78rem', color: 'rgba(203, 213, 225, 0.65)', margin: '2px 0 0 0' }}>
                                                    Atendimento dedicado para o seu {displayRole}
                                                </p>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            data-no-glass="true"
                                            onClick={() => setIsSupportModalOpen(false)}
                                            aria-label="Fechar"
                                            style={{
                                                width: '32px',
                                                height: '32px',
                                                borderRadius: '50%',
                                                background: 'rgba(255, 255, 255, 0.06)',
                                                border: '1px solid rgba(255, 255, 255, 0.1)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: 'rgba(255, 255, 255, 0.72)',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            <X size={15} />
                                        </button>
                                    </div>

                                    <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                        {/* Canal direto por e-mail */}
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                gap: '12px',
                                                padding: '12px 14px',
                                                borderRadius: '14px',
                                                background: 'rgba(255, 255, 255, 0.035)',
                                                border: '1px solid rgba(255, 255, 255, 0.08)'
                                            }}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                                                <Mail size={16} color="#60a5fa" style={{ flexShrink: 0 }} />
                                                <div style={{ minWidth: 0 }}>
                                                    <div style={{ fontSize: '0.72rem', color: 'rgba(148, 163, 184, 0.8)' }}>E-mail oficial</div>
                                                    <div style={{ fontSize: '0.84rem', fontWeight: 500, color: '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        suporte@bexly.com.br
                                                    </div>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                data-no-glass="true"
                                                onClick={() => {
                                                    navigator.clipboard?.writeText('suporte@bexly.com.br');
                                                    setSupportCopied(true);
                                                    setTimeout(() => setSupportCopied(false), 2000);
                                                }}
                                                style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    padding: '7px 12px',
                                                    borderRadius: '10px',
                                                    background: 'rgba(255, 255, 255, 0.07)',
                                                    border: '1px solid rgba(255, 255, 255, 0.12)',
                                                    color: supportCopied ? '#4ade80' : '#ffffff',
                                                    fontSize: '0.76rem',
                                                    fontWeight: 500,
                                                    cursor: 'pointer',
                                                    whiteSpace: 'nowrap'
                                                }}
                                            >
                                                {supportCopied ? <Check size={13} /> : <Copy size={13} />}
                                                <span>{supportCopied ? 'Copiado' : 'Copiar'}</span>
                                            </button>
                                        </div>

                                        {supportSent ? (
                                            <div
                                                style={{
                                                    padding: '22px 16px',
                                                    borderRadius: '16px',
                                                    background: 'rgba(16, 185, 129, 0.10)',
                                                    border: '1px solid rgba(16, 185, 129, 0.28)',
                                                    textAlign: 'center',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    alignItems: 'center',
                                                    gap: '8px'
                                                }}
                                            >
                                                <Check size={22} color="#34d399" />
                                                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#ffffff' }}>
                                                    Mensagem enviada para a equipe Bexly!
                                                </div>
                                                <div style={{ fontSize: '0.78rem', color: 'rgba(203, 213, 225, 0.72)' }}>
                                                    Responderemos diretamente no seu e-mail ({displayEmail || 'cadastrado'}) em instantes.
                                                </div>
                                            </div>
                                        ) : (
                                            <form
                                                onSubmit={(e) => {
                                                    e.preventDefault();
                                                    if (!supportMessage.trim()) return;
                                                    setSupportSent(true);
                                                    setSupportMessage('');
                                                }}
                                                style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
                                            >
                                                <label
                                                    htmlFor="bexly-support-message"
                                                    style={{ fontSize: '0.78rem', fontWeight: 500, color: 'rgba(226, 232, 240, 0.8)' }}
                                                >
                                                    Como podemos ajudar você hoje?
                                                </label>
                                                <textarea
                                                    id="bexly-support-message"
                                                    rows={4}
                                                    value={supportMessage}
                                                    onChange={(e) => setSupportMessage(e.target.value)}
                                                    placeholder="Descreva sua dúvida, automação ou solicitação..."
                                                    style={{
                                                        width: '100%',
                                                        padding: '12px 14px',
                                                        borderRadius: '14px',
                                                        background: 'rgba(255, 255, 255, 0.04)',
                                                        border: '1px solid rgba(147, 197, 253, 0.2)',
                                                        color: '#ffffff',
                                                        fontSize: '0.84rem',
                                                        resize: 'none',
                                                        outline: 'none',
                                                        fontFamily: 'inherit'
                                                    }}
                                                />
                                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
                                                    <button
                                                        type="button"
                                                        data-no-glass="true"
                                                        onClick={() => setIsSupportModalOpen(false)}
                                                        style={{
                                                            padding: '9px 16px',
                                                            background: 'rgba(255, 255, 255, 0.06)',
                                                            border: '1px solid rgba(255, 255, 255, 0.1)',
                                                            borderRadius: '12px',
                                                            color: 'rgba(226, 232, 240, 0.9)',
                                                            fontSize: '0.82rem',
                                                            fontWeight: 500,
                                                            cursor: 'pointer'
                                                        }}
                                                    >
                                                        Fechar
                                                    </button>
                                                    <button
                                                        type="submit"
                                                        data-no-glass="true"
                                                        disabled={!supportMessage.trim()}
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '7px',
                                                            padding: '9px 18px',
                                                            background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                                                            border: '1px solid rgba(147, 197, 253, 0.45)',
                                                            borderRadius: '12px',
                                                            color: '#ffffff',
                                                            fontSize: '0.82rem',
                                                            fontWeight: 600,
                                                            cursor: supportMessage.trim() ? 'pointer' : 'not-allowed',
                                                            opacity: supportMessage.trim() ? 1 : 0.5,
                                                            boxShadow: '0 8px 22px -6px rgba(37, 99, 235, 0.65)'
                                                        }}
                                                    >
                                                        <Send size={13} />
                                                        <span>Enviar Solicitação</span>
                                                    </button>
                                                </div>
                                            </form>
                                        )}
                                    </div>
                                </motion.div>
                            </motion.div>
                        )}
                    </AnimatePresence>,
                    document.body
                )}

            {/* Main Content Area — largura fixa sem deslocamento quando a sidebar expande no hover */}
            <main
                style={{
                    marginLeft: COLLAPSED_W + GAP * 2,
                    flex: 1,
                    position: 'relative',
                    zIndex: 1,
                    background: 'transparent',
                    minHeight: '100vh',
                    display: 'flex',
                    flexDirection: 'column',
                    minWidth: 0
                }}
            >
                {/* Barra superior direita: Pesquisa limpa + Sino de Notificações + Foto de Perfil */}
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '18px 32px 0 32px',
                        position: 'relative',
                        zIndex: 45
                    }}
                >
                    {/* Barra de Pesquisa limpa (sem fotos de membros) */}
                    <div ref={topSearchBoxRef} style={{ position: 'relative' }}>
                        <div
                            onClick={() => topSearchRef.current?.focus()}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '9px',
                                height: '40px',
                                width: isTopSearchFocused || topSearch ? '265px' : '225px',
                                padding: '0 14px',
                                borderRadius: '9999px',
                                background: 'rgba(13, 18, 30, 0.84)',
                                border: isTopSearchFocused
                                    ? '1px solid rgba(96, 165, 250, 0.45)'
                                    : '1px solid rgba(255, 255, 255, 0.10)',
                                boxShadow: isTopSearchFocused
                                    ? '0 10px 28px -8px rgba(37, 99, 235, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.14)'
                                    : '0 8px 22px -8px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.10)',
                                backdropFilter: 'blur(20px)',
                                WebkitBackdropFilter: 'blur(20px)',
                                cursor: 'text',
                                transition: 'width 0.24s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease, box-shadow 0.2s ease'
                            }}
                        >
                            <Search size={15} strokeWidth={2} style={{ color: 'rgba(255, 255, 255, 0.72)', flexShrink: 0 }} />
                            <input
                                ref={topSearchRef}
                                value={topSearch}
                                onChange={(e) => setTopSearch(e.target.value)}
                                onFocus={() => {
                                    setIsTopSearchFocused(true);
                                    setIsNotificationsOpen(false);
                                    setIsProfileMenuOpen(false);
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && topResults[0]) {
                                        navigate(topResults[0].to);
                                        setTopSearch('');
                                        setIsTopSearchFocused(false);
                                        topSearchRef.current?.blur();
                                    }
                                    if (e.key === 'Escape') {
                                        setTopSearch('');
                                        setIsTopSearchFocused(false);
                                        topSearchRef.current?.blur();
                                    }
                                }}
                                placeholder="Buscar..."
                                style={{
                                    flex: 1,
                                    minWidth: 0,
                                    background: 'none',
                                    border: 'none',
                                    outline: 'none',
                                    color: '#ffffff',
                                    fontSize: '0.82rem'
                                }}
                            />
                            <span
                                style={{
                                    fontSize: '0.64rem',
                                    color: 'rgba(255, 255, 255, 0.48)',
                                    padding: '2px 6px',
                                    borderRadius: '6px',
                                    border: '1px solid rgba(255, 255, 255, 0.10)',
                                    background: 'rgba(255, 255, 255, 0.04)',
                                    whiteSpace: 'nowrap',
                                    flexShrink: 0
                                }}
                            >
                                ⌘K
                            </span>
                        </div>

                        <AnimatePresence>
                            {isTopSearchFocused && topSearch.trim().length > 0 && (
                                <motion.div
                                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                                    transition={{ duration: 0.15 }}
                                    style={{
                                        position: 'absolute',
                                        top: 'calc(100% + 8px)',
                                        left: 0,
                                        right: 0,
                                        padding: '6px',
                                        borderRadius: '16px',
                                        background: 'rgba(11, 15, 25, 0.95)',
                                        border: '1px solid rgba(147, 197, 253, 0.2)',
                                        backdropFilter: 'blur(24px)',
                                        WebkitBackdropFilter: 'blur(24px)',
                                        boxShadow: '0 20px 48px -12px rgba(0, 0, 0, 0.85)',
                                        zIndex: 60,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '2px'
                                    }}
                                >
                                    {topResults.length > 0 ? (
                                        topResults.map(r => (
                                            <button
                                                key={r.to}
                                                type="button"
                                                data-no-glass="true"
                                                onMouseDown={() => {
                                                    navigate(r.to);
                                                    setTopSearch('');
                                                    setIsTopSearchFocused(false);
                                                }}
                                                style={{
                                                    width: '100%',
                                                    textAlign: 'left',
                                                    padding: '8px 12px',
                                                    borderRadius: '10px',
                                                    border: 'none',
                                                    background: 'transparent',
                                                    color: 'rgba(255, 255, 255, 0.86)',
                                                    fontSize: '0.82rem',
                                                    fontWeight: 500,
                                                    cursor: 'pointer'
                                                }}
                                                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(59, 130, 246, 0.16)'; e.currentTarget.style.color = '#ffffff'; }}
                                                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255, 255, 255, 0.86)'; }}
                                            >
                                                {r.label}
                                            </button>
                                        ))
                                    ) : (
                                        <div style={{ padding: '10px 12px', fontSize: '0.78rem', color: 'rgba(255, 255, 255, 0.45)' }}>
                                            Nenhuma página encontrada
                                        </div>
                                    )}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Sino de Notificações Bexly (igual à referência) */}
                    <div ref={notificationsRef} style={{ position: 'relative' }}>
                        <motion.button
                            type="button"
                            data-no-glass="true"
                            whileHover={{ scale: 1.06 }}
                            whileTap={{ scale: 0.94 }}
                            onClick={() => {
                                setIsNotificationsOpen(prev => !prev);
                                setIsProfileMenuOpen(false);
                            }}
                            title="Notificações Bexly"
                            aria-label="Notificações"
                            style={{
                                width: '40px',
                                height: '40px',
                                borderRadius: '50%',
                                padding: 0,
                                background: 'rgba(13, 18, 30, 0.86)',
                                border: isNotificationsOpen
                                    ? '1px solid rgba(96, 165, 250, 0.45)'
                                    : '1px solid rgba(255, 255, 255, 0.10)',
                                boxShadow: '0 8px 22px -6px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.12)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                color: '#ffffff'
                            }}
                        >
                            <Bell size={17} fill="#ffffff" color="#ffffff" />
                        </motion.button>

                        <AnimatePresence>
                            {isNotificationsOpen && (
                                <motion.div
                                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                                    style={{
                                        position: 'absolute',
                                        top: 'calc(100% + 10px)',
                                        right: 0,
                                        width: '296px',
                                        borderRadius: '18px',
                                        background: 'rgba(11, 15, 25, 0.95)',
                                        border: '1px solid rgba(147, 197, 253, 0.22)',
                                        backdropFilter: 'blur(26px) saturate(180%)',
                                        WebkitBackdropFilter: 'blur(26px) saturate(180%)',
                                        boxShadow: '0 22px 54px -12px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.16)',
                                        overflow: 'hidden',
                                        zIndex: 60
                                    }}
                                >
                                    <div style={{ padding: '14px 16px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#ffffff' }}>
                                            Notificações Bexly
                                        </span>
                                        <span style={{ fontSize: '0.68rem', color: '#93c5fd', background: 'rgba(59, 130, 246, 0.16)', border: '1px solid rgba(96, 165, 250, 0.28)', padding: '2px 8px', borderRadius: '9999px', fontWeight: 500 }}>
                                            Em dia
                                        </span>
                                    </div>
                                    <div style={{ padding: '24px 18px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                        <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(59, 130, 246, 0.14)', border: '1px solid rgba(96, 165, 250, 0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <Bell size={16} color="#93c5fd" />
                                        </div>
                                        <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#ffffff' }}>
                                            Nenhuma notificação no momento
                                        </div>
                                        <div style={{ fontSize: '0.74rem', color: 'rgba(203, 213, 225, 0.62)', lineHeight: 1.45 }}>
                                            Os avisos e comunicados enviados pela Bexly aparecerão aqui automaticamente.
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Foto de perfil circular */}
                    <div ref={profileMenuRef} style={{ position: 'relative' }}>
                        <motion.button
                            type="button"
                            data-no-glass="true"
                            whileHover={{ scale: 1.06 }}
                            whileTap={{ scale: 0.94 }}
                            onClick={() => {
                                setIsProfileMenuOpen(prev => !prev);
                                setIsNotificationsOpen(false);
                            }}
                            title={`${displayName} — Opções do perfil`}
                            style={{
                                width: '40px',
                                height: '40px',
                                borderRadius: '50%',
                                padding: 0,
                                border: '1.5px solid rgba(255, 255, 255, 0.22)',
                                background: 'rgba(15, 23, 42, 0.7)',
                                boxShadow: '0 8px 24px -6px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
                                cursor: 'pointer',
                                overflow: 'hidden',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}
                        >
                            {avatarUrl ? (
                                <img
                                    src={avatarUrl}
                                    alt={displayName}
                                    referrerPolicy="no-referrer"
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        objectFit: 'cover',
                                        display: 'block'
                                    }}
                                />
                            ) : (
                                <div
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        background: isAdmin
                                            ? 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)'
                                            : 'linear-gradient(135deg, #64748b 0%, #475569 100%)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontWeight: 700,
                                        fontSize: '0.82rem',
                                        color: '#ffffff'
                                    }}
                                >
                                    {initials}
                                </div>
                            )}
                        </motion.button>

                        <AnimatePresence>
                            {isProfileMenuOpen && (
                                <motion.div
                                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                                    style={{
                                        position: 'absolute',
                                        top: 'calc(100% + 10px)',
                                        right: 0,
                                        width: '238px',
                                        padding: '10px',
                                        borderRadius: '18px',
                                        background: 'rgba(11, 15, 25, 0.94)',
                                        border: '1px solid rgba(147, 197, 253, 0.22)',
                                        backdropFilter: 'blur(26px) saturate(180%)',
                                        WebkitBackdropFilter: 'blur(26px) saturate(180%)',
                                        boxShadow: '0 22px 54px -12px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.16)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '4px',
                                        zIndex: 60
                                    }}
                                >
                                    <div style={{ padding: '6px 8px 10px 8px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', marginBottom: '4px' }}>
                                        <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#ffffff', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayName}</span>
                                            {isAdmin && <ShieldCheck size={13} color="#60a5fa" style={{ flexShrink: 0 }} />}
                                        </div>
                                        {displayEmail && (
                                            <div style={{ fontSize: '0.72rem', color: 'rgba(255, 255, 255, 0.5)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '2px' }}>
                                                {displayEmail}
                                            </div>
                                        )}
                                        <div style={{ fontSize: '0.68rem', color: '#93c5fd', fontWeight: 500, marginTop: '4px' }}>
                                            {displayRole}
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        data-no-glass="true"
                                        onClick={handleOpenNameModal}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '9px',
                                            width: '100%',
                                            padding: '8px 10px',
                                            borderRadius: '10px',
                                            border: 'none',
                                            background: 'transparent',
                                            color: 'rgba(255, 255, 255, 0.86)',
                                            fontSize: '0.8rem',
                                            fontWeight: 500,
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            transition: 'background 0.15s ease, color 0.15s ease'
                                        }}
                                        onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'; e.currentTarget.style.color = '#ffffff'; }}
                                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255, 255, 255, 0.86)'; }}
                                    >
                                        <Pencil size={14} />
                                        <span>Alterar nome de perfil</span>
                                    </button>

                                    <button
                                        type="button"
                                        data-no-glass="true"
                                        onClick={() => {
                                            setIsProfileMenuOpen(false);
                                            setIsAvatarModalOpen(true);
                                        }}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '9px',
                                            width: '100%',
                                            padding: '8px 10px',
                                            borderRadius: '10px',
                                            border: 'none',
                                            background: 'transparent',
                                            color: 'rgba(255, 255, 255, 0.86)',
                                            fontSize: '0.8rem',
                                            fontWeight: 500,
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            transition: 'background 0.15s ease, color 0.15s ease'
                                        }}
                                        onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'; e.currentTarget.style.color = '#ffffff'; }}
                                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255, 255, 255, 0.86)'; }}
                                    >
                                        <Camera size={14} />
                                        <span>Alterar foto de perfil</span>
                                    </button>

                                    <button
                                        type="button"
                                        data-no-glass="true"
                                        onClick={() => {
                                            setIsProfileMenuOpen(false);
                                            navigate('/settings');
                                        }}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '9px',
                                            width: '100%',
                                            padding: '8px 10px',
                                            borderRadius: '10px',
                                            border: 'none',
                                            background: 'transparent',
                                            color: 'rgba(255, 255, 255, 0.86)',
                                            fontSize: '0.8rem',
                                            fontWeight: 500,
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            transition: 'background 0.15s ease, color 0.15s ease'
                                        }}
                                        onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'; e.currentTarget.style.color = '#ffffff'; }}
                                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255, 255, 255, 0.86)'; }}
                                    >
                                        <Settings size={14} />
                                        <span>Configurações do perfil</span>
                                    </button>

                                    <div style={{ height: '1px', background: 'rgba(255, 255, 255, 0.08)', margin: '2px 4px' }} />

                                    <button
                                        type="button"
                                        data-no-glass="true"
                                        onClick={() => {
                                            setIsProfileMenuOpen(false);
                                            handleLogout();
                                        }}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '9px',
                                            width: '100%',
                                            padding: '8px 10px',
                                            borderRadius: '10px',
                                            border: 'none',
                                            background: 'transparent',
                                            color: '#fca5a5',
                                            fontSize: '0.8rem',
                                            fontWeight: 500,
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            transition: 'background 0.15s ease, color 0.15s ease'
                                        }}
                                        onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(239, 68, 68, 0.14)'; e.currentTarget.style.color = '#fecaca'; }}
                                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#fca5a5'; }}
                                    >
                                        <LogOut size={14} />
                                        <span>Sair da conta</span>
                                    </button>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>

                {/* Staggered Animated Tab Entrance */}
                <AnimatePresence mode="wait">
                    <motion.div
                        key={location.pathname}
                        initial={{ opacity: 0, y: 22, filter: 'blur(16px)', scale: 0.985 }}
                        animate={{ opacity: 1, y: 0, filter: 'blur(0px)', scale: 1 }}
                        exit={{ opacity: 0, y: -16, filter: 'blur(12px)', scale: 0.985 }}
                        transition={{ type: 'spring', stiffness: 280, damping: 26, mass: 0.8 }}
                        style={{ padding: '10px 32px 48px 32px' }}
                    >
                        {children}
                    </motion.div>
                </AnimatePresence>
            </main>

            <style>{`
                .bexly-sidebar-nav::-webkit-scrollbar { width: 0; height: 0; }
                .bexly-sidebar-nav { scrollbar-width: none; }
            `}</style>
        </div>
    );
};

export default DashboardLayout;
