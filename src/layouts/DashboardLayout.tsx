import { useState, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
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
    Camera
} from 'lucide-react';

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
    const { user, dbUser, isAdmin, displayRole, signOut } = useAuth();

    const [isSidebarHovered, setIsSidebarHovered] = useState<boolean>(false);
    const [isSearchFocused, setIsSearchFocused] = useState<boolean>(false);
    const [hovered, setHovered] = useState<string | null>(null);
    const [builderOpen, setBuilderOpen] = useState<boolean>(true);
    const [search, setSearch] = useState('');
    const [isAvatarModalOpen, setIsAvatarModalOpen] = useState<boolean>(false);
    const [isProfileMenuOpen, setIsProfileMenuOpen] = useState<boolean>(false);
    const searchRef = useRef<HTMLInputElement>(null);
    const profileMenuRef = useRef<HTMLDivElement>(null);

    const isExpanded = isSidebarHovered || isSearchFocused || search.length > 0;
    const collapsed = !isExpanded;

    // Fecha o menu do perfil ao clicar fora ou pressionar Escape
    useEffect(() => {
        if (!isProfileMenuOpen) return;
        const onMouseDown = (e: MouseEvent) => {
            if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
                setIsProfileMenuOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsProfileMenuOpen(false);
        };
        document.addEventListener('mousedown', onMouseDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onMouseDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [isProfileMenuOpen]);

    // Atalho ⌘K / Ctrl+K para focar a busca
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setIsSearchFocused(true);
                setTimeout(() => searchRef.current?.focus(), 50);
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

                {/* Navegação */}
                <LayoutGroup>
                    <nav
                        onMouseLeave={() => setHovered(null)}
                        style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '0 10px 14px 10px' }}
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

                        <div style={{ height: '8px' }} />
                        <SidebarItem id="settings" to="/settings" icon={Settings} label="Configurações" active={isActive('/settings')} {...common} />
                    </nav>
                </LayoutGroup>
            </motion.aside>

            {/* Modal de Troca de Avatar */}
            <AvatarPickerModal isOpen={isAvatarModalOpen} onClose={() => setIsAvatarModalOpen(false)} />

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
                {/* Foto de perfil no canto superior direito da página */}
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        padding: '18px 32px 0 32px',
                        position: 'relative',
                        zIndex: 45
                    }}
                >
                    <div ref={profileMenuRef} style={{ position: 'relative' }}>
                        <motion.button
                            type="button"
                            data-no-glass="true"
                            whileHover={{ scale: 1.06 }}
                            whileTap={{ scale: 0.94 }}
                            onClick={() => setIsProfileMenuOpen(prev => !prev)}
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
                                        width: '232px',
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
