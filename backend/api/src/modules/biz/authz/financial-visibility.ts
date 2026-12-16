/** Financial visibility classifications — sourced from p16/financial-visibility-registry.json. */
import type { CanonicalRoleTemplateId } from './role-templates';

export const FINANCIAL_VISIBILITY_LEVELS = [
  'NONE',
  'TRANSACTION_LOCAL',
  'OPERATIONAL',
  'COMPANY_FINANCIAL',
  'GOVERNANCE',
] as const;

export type FinancialVisibilityLevel = (typeof FINANCIAL_VISIBILITY_LEVELS)[number];

export const ROLE_FINANCIAL_VISIBILITY: Record<CanonicalRoleTemplateId, {
  level: FinancialVisibilityLevel;
  mayViewCompanyProfit: boolean;
  financeProfitDefault: boolean | null;
}> = {
  'ROLE-TPL-OWNER': {
    level: 'GOVERNANCE',
    mayViewCompanyProfit: true,
    financeProfitDefault: null,
  },
  'ROLE-TPL-ADMIN': {
    level: 'COMPANY_FINANCIAL',
    mayViewCompanyProfit: true,
    financeProfitDefault: null,
  },
  'ROLE-TPL-MANAGER': {
    level: 'OPERATIONAL',
    mayViewCompanyProfit: false,
    financeProfitDefault: null,
  },
  'ROLE-TPL-FINANCE': {
    level: 'OPERATIONAL',
    mayViewCompanyProfit: false,
    financeProfitDefault: false,
  },
  'ROLE-TPL-SALES': {
    level: 'OPERATIONAL',
    mayViewCompanyProfit: false,
    financeProfitDefault: null,
  },
  'ROLE-TPL-PURCHASE': {
    level: 'OPERATIONAL',
    mayViewCompanyProfit: false,
    financeProfitDefault: null,
  },
  'ROLE-TPL-INVENTORY': {
    level: 'OPERATIONAL',
    mayViewCompanyProfit: false,
    financeProfitDefault: null,
  },
  'ROLE-TPL-PRODUCTION': {
    level: 'OPERATIONAL',
    mayViewCompanyProfit: false,
    financeProfitDefault: null,
  },
  'ROLE-TPL-MARKETING': {
    level: 'OPERATIONAL',
    mayViewCompanyProfit: false,
    financeProfitDefault: null,
  },
  'ROLE-TPL-CASHIER': {
    level: 'TRANSACTION_LOCAL',
    mayViewCompanyProfit: false,
    financeProfitDefault: null,
  },
  'ROLE-TPL-VIEWER': {
    level: 'OPERATIONAL',
    mayViewCompanyProfit: false,
    financeProfitDefault: null,
  },
};

export function canViewProfit(roleId: CanonicalRoleTemplateId, hasExplicitProfitGrant: boolean): boolean {
  const cfg = ROLE_FINANCIAL_VISIBILITY[roleId];
  if (hasExplicitProfitGrant) return true;
  if (cfg.financeProfitDefault === false) return false;
  return cfg.mayViewCompanyProfit;
}
