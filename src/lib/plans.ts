export type PlanTier = 'free' | 'basic' | 'pro' | 'black';

export interface PlanConfig {
  id: PlanTier;
  label: string;
  maxAccounts: number;
  maxAutomations: number | null; // null = ilimitadas
  unlimitedAutomations: boolean;
  summary: string;
  badgeStyle: {
    background: string;
    border: string;
    color: string;
    boxShadow: string;
  };
}

export const PLAN_CONFIGS: Record<PlanTier, PlanConfig> = {
  free: {
    id: 'free',
    label: 'Gratuito',
    maxAccounts: 1,
    maxAutomations: 2,
    unlimitedAutomations: false,
    summary: '1 conta • Automações limitadas',
    badgeStyle: {
      background: 'rgba(148, 163, 184, 0.16)',
      border: '1px solid rgba(148, 163, 184, 0.30)',
      color: '#cbd5e1',
      boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.12)',
    },
  },
  basic: {
    id: 'basic',
    label: 'Plano Basic',
    maxAccounts: 1,
    maxAutomations: 5,
    unlimitedAutomations: false,
    summary: '1 conta • Automações limitadas',
    badgeStyle: {
      background: 'rgba(56, 189, 248, 0.20)',
      border: '1px solid rgba(125, 211, 252, 0.34)',
      color: '#bae6fd',
      boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.16)',
    },
  },
  pro: {
    id: 'pro',
    label: 'Plano Pro',
    maxAccounts: 1,
    maxAutomations: null,
    unlimitedAutomations: true,
    summary: '1 conta • Automações ilimitadas',
    badgeStyle: {
      background: 'rgba(37, 99, 235, 0.28)',
      border: '1px solid rgba(96, 165, 250, 0.36)',
      color: '#93c5fd',
      boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 4px 14px -4px rgba(37, 99, 235, 0.45)',
    },
  },
  black: {
    id: 'black',
    label: 'Plano Black',
    maxAccounts: 2,
    maxAutomations: null,
    unlimitedAutomations: true,
    summary: '2 contas • Automações ilimitadas',
    badgeStyle: {
      background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.16) 0%, rgba(15, 23, 42, 0.92) 55%, rgba(30, 41, 59, 0.95) 100%)',
      border: '1px solid rgba(255, 255, 255, 0.32)',
      color: '#ffffff',
      boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.35), 0 4px 16px -4px rgba(0, 0, 0, 0.75)',
    },
  },
};

export function normalizePlanTier(raw?: string | null, isAdmin?: boolean): PlanTier {
  if (isAdmin) return 'black';
  const value = (raw || '').toLowerCase().trim();
  if (value === 'black' || value === 'plano black' || value === 'premium') return 'black';
  if (value === 'pro' || value === 'plano pro') return 'pro';
  if (value === 'basic' || value === 'plano basic' || value === 'basico' || value === 'básico') return 'basic';
  return 'free';
}

export function getSidebarRoleLabel(plan: PlanTier, isAdmin: boolean): string {
  if (isAdmin) return 'Administrador / Plano Black';
  return PLAN_CONFIGS[plan].label;
}
