/**
 * NXT-B04.1 — Trading Pulse read projection.
 * Aggregates posted journal lines, obligations, and existing ledgers.
 * Does not invent revenue, tax, cash, order, or stock figures.
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { evaluateAuthorization } from './authz/authorize';
import { loadMomentGrantPermissions } from './authz/moment-access';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { listApprovalQueueQuery } from './approval-queries';
import { assertActiveCompanyMember } from './membership-authz';

export type FactAvailability = 'live' | 'zero' | 'unavailable' | 'insufficient_data' | 'forbidden';

export interface MoneyFact {
  availability: FactAvailability;
  amount: string | null;
  currencyCode: string | null;
  source: string | null;
  reasonCode: string | null;
}

const PURCHASE_DOCUMENT_TYPES = [
  'PURCHASE_RECEIPT',
  'PENDING_RECEIPT',
  'PENDING_RECEIPT_CLEAR',
  'DIRECT_ACQUIRE',
  'GRNI_MATCH',
  'PURCHASE_INVOICE',
  'ACQUISITION_PRICE_ADJUSTMENT',
] as const;

const STORED_BALANCE_COLUMNS = ['balance_amount', 'current_balance', 'book_balance', 'balance'] as const;

function canonicalAmount(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  return n.toFixed(4).replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
}

function moneyFact(input: {
  availability: FactAvailability;
  amount?: string | null;
  currencyCode: string;
  source?: string | null;
  reasonCode?: string | null;
}): MoneyFact {
  const hidden = input.availability === 'unavailable' || input.availability === 'insufficient_data' || input.availability === 'forbidden';
  return {
    availability: input.availability,
    amount: hidden ? null : (input.amount ?? null),
    currencyCode: input.availability === 'forbidden' ? null : input.currencyCode,
    source: hidden ? null : (input.source ?? null),
    reasonCode: input.reasonCode ?? null,
  };
}

function summedMoney(input: {
  amountRaw: string;
  evidenceCount: number;
  currencyCode: string;
  source: string;
  insufficient?: boolean;
  reasonCode?: string | null;
}): MoneyFact {
  if (input.insufficient) {
    return moneyFact({
      availability: 'insufficient_data',
      currencyCode: input.currencyCode,
      reasonCode: input.reasonCode ?? 'INSUFFICIENT_DATA',
    });
  }
  const amount = canonicalAmount(input.amountRaw);
  if (amount == null) {
    return moneyFact({
      availability: 'insufficient_data',
      currencyCode: input.currencyCode,
      source: input.source,
      reasonCode: 'AMOUNT_UNPARSEABLE',
    });
  }
  if (input.evidenceCount === 0 || amount === '0') {
    return moneyFact({
      availability: 'zero',
      amount: '0',
      currencyCode: input.currencyCode,
      source: input.source,
      reasonCode: input.reasonCode ?? null,
    });
  }
  return moneyFact({
    availability: 'live',
    amount,
    currencyCode: input.currencyCode,
    source: input.source,
    reasonCode: input.reasonCode ?? null,
  });
}

function forbiddenMoney(reasonCode: string): MoneyFact {
  return {
    availability: 'forbidden',
    amount: null,
    currencyCode: null,
    source: null,
    reasonCode,
  };
}

function allowed(decision: string): boolean {
  return decision === 'Allow';
}

function asCount(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

interface JournalFacts {
  sales_amount: string;
  sales_lines: number;
  suspense_sale_lines: number;
  expense_amount: string;
  expense_lines: number;
  purchase_journals: number;
  purchase_inventory_amount: string;
  purchase_inventory_lines: number;
  purchase_ap_amount: string;
  purchase_ap_lines: number;
  collection_amount: string;
  collection_journals: number;
  collection_cash_lines: number;
  payment_amount: string;
  payment_journals: number;
  payment_cash_lines: number;
  cash_amount: string;
  cash_lines: number;
  tax_lines: number;
  output_gst: string;
  input_gst: string;
}

interface ObligationFacts {
  ar_open: number;
  ar_outstanding: string;
  ar_foreign: number;
  ap_open: number;
  ap_outstanding: string;
  ap_foreign: number;
  overdue: number;
  undated: number;
  dated: number;
  open_count: number;
}

export async function getTradingPulseProjection(
  client: PoolClient,
  ctx: RequestContext,
  input: { companyId: string; momentId?: string | null }
) {
  const access = await assertActiveCompanyMember(client, ctx, input.companyId);
  const currencyCode = access.company.baseCurrencyCode.trim();
  const momentId = input.momentId ?? null;

  if (momentId) {
    const moment = await client.query(
      `SELECT 1 FROM biz.business_moment WHERE company_id = $1 AND moment_id = $2`,
      [input.companyId, momentId]
    );
    if (!moment.rows[0]) {
      throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
    }
  }

  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  }

  let momentGrantPermissions: string[] | undefined;
  if (momentId) {
    const grant = await loadMomentGrantPermissions(client, input.companyId, momentId, ctx.userId);
    momentGrantPermissions = grant?.permissions ?? [];
  }

  const authzBase = {
    actorUserId: ctx.userId,
    companyId: input.companyId,
    membershipStatus: 'ACTIVE' as const,
    roleId,
    momentGrantPermissions,
    resource: {
      companyId: input.companyId,
      momentId: momentId ?? undefined,
      accessMode: 'COMPANY' as const,
      financialSensitivity: 'operational' as const,
    },
  };

  const financeAllowed = allowed(
    evaluateAuthorization({
      ...authzBase,
      action: 'trading.pulse.finance',
      requiredPermissions: ['PERM-FIN-READ'],
    }).decision
  );
  const inventoryAllowed = allowed(
    evaluateAuthorization({
      ...authzBase,
      action: 'trading.pulse.inventory',
      requiredPermissions: ['PERM-INV-READ'],
      resource: { ...authzBase.resource, financialSensitivity: 'none' },
    }).decision
  );

  const journal = financeAllowed
    ? (
        await client.query<JournalFacts>(
          `WITH lines AS (
             SELECT je.journal_entry_id,
                    je.source_document_type,
                    jl.account_code,
                    jl.debit_base,
                    jl.credit_base
               FROM biz.journal_entry je
               JOIN biz.journal_line jl
                 ON jl.journal_entry_id = je.journal_entry_id
                AND jl.company_id = je.company_id
              WHERE je.company_id = $1
                AND je.status = 'POSTED'
                AND ($2::uuid IS NULL OR je.moment_id = $2)
           )
           SELECT
             COALESCE(SUM(credit_base - debit_base) FILTER (WHERE account_code = 'SALES'), 0)::text AS sales_amount,
             COUNT(*) FILTER (WHERE account_code = 'SALES')::int AS sales_lines,
             COUNT(*) FILTER (WHERE account_code = 'SUSPENSE' AND source_document_type = 'SALE_INVOICE')::int AS suspense_sale_lines,
             COALESCE(SUM(debit_base - credit_base) FILTER (WHERE account_code = 'EXPENSE'), 0)::text AS expense_amount,
             COUNT(*) FILTER (WHERE account_code = 'EXPENSE')::int AS expense_lines,
             COUNT(DISTINCT journal_entry_id) FILTER (WHERE source_document_type = ANY($3::text[]))::int AS purchase_journals,
             COALESCE(SUM(debit_base - credit_base) FILTER (
               WHERE account_code IN ('INVENTORY', 'INVENTORY_PENDING_RECEIPT')
                 AND source_document_type = ANY($3::text[])
             ), 0)::text AS purchase_inventory_amount,
             COUNT(*) FILTER (
               WHERE account_code IN ('INVENTORY', 'INVENTORY_PENDING_RECEIPT')
                 AND source_document_type = ANY($3::text[])
             )::int AS purchase_inventory_lines,
             COALESCE(SUM(credit_base - debit_base) FILTER (
               WHERE account_code = 'AP' AND source_document_type = ANY($3::text[])
             ), 0)::text AS purchase_ap_amount,
             COUNT(*) FILTER (
               WHERE account_code = 'AP' AND source_document_type = ANY($3::text[])
             )::int AS purchase_ap_lines,
             COALESCE(SUM(debit_base - credit_base) FILTER (
               WHERE source_document_type = 'COLLECTION' AND account_code IN ('CASH', 'BANK')
             ), 0)::text AS collection_amount,
             COUNT(DISTINCT journal_entry_id) FILTER (WHERE source_document_type = 'COLLECTION')::int AS collection_journals,
             COUNT(*) FILTER (
               WHERE source_document_type = 'COLLECTION' AND account_code IN ('CASH', 'BANK')
             )::int AS collection_cash_lines,
             COALESCE(SUM(credit_base - debit_base) FILTER (
               WHERE source_document_type = 'PAYMENT' AND account_code IN ('CASH', 'BANK')
             ), 0)::text AS payment_amount,
             COUNT(DISTINCT journal_entry_id) FILTER (WHERE source_document_type = 'PAYMENT')::int AS payment_journals,
             COUNT(*) FILTER (
               WHERE source_document_type = 'PAYMENT' AND account_code IN ('CASH', 'BANK')
             )::int AS payment_cash_lines,
             COALESCE(SUM(debit_base - credit_base) FILTER (WHERE account_code IN ('CASH', 'BANK')), 0)::text AS cash_amount,
             COUNT(*) FILTER (WHERE account_code IN ('CASH', 'BANK'))::int AS cash_lines,
             COUNT(*) FILTER (WHERE account_code IN ('TAX_PAYABLE', 'TAX_RECOVERABLE'))::int AS tax_lines,
             COALESCE(SUM(credit_base - debit_base) FILTER (WHERE account_code = 'TAX_PAYABLE'), 0)::text AS output_gst,
             COALESCE(SUM(debit_base - credit_base) FILTER (WHERE account_code = 'TAX_RECOVERABLE'), 0)::text AS input_gst
           FROM lines`,
          [input.companyId, momentId, PURCHASE_DOCUMENT_TYPES]
        )
      ).rows[0]
    : null;
  if (journal) {
    journal.sales_lines = asCount(journal.sales_lines);
    journal.suspense_sale_lines = asCount(journal.suspense_sale_lines);
    journal.expense_lines = asCount(journal.expense_lines);
    journal.purchase_journals = asCount(journal.purchase_journals);
    journal.purchase_inventory_lines = asCount(journal.purchase_inventory_lines);
    journal.purchase_ap_lines = asCount(journal.purchase_ap_lines);
    journal.collection_journals = asCount(journal.collection_journals);
    journal.collection_cash_lines = asCount(journal.collection_cash_lines);
    journal.payment_journals = asCount(journal.payment_journals);
    journal.payment_cash_lines = asCount(journal.payment_cash_lines);
    journal.cash_lines = asCount(journal.cash_lines);
    journal.tax_lines = asCount(journal.tax_lines);
  }

  const obligations = financeAllowed
    ? (
        await client.query<ObligationFacts>(
          `SELECT
             COUNT(*) FILTER (
               WHERE obligation_kind = 'RECEIVABLE' AND status IN ('OPEN', 'PARTIAL')
             )::int AS ar_open,
             COALESCE(SUM(outstanding_amount) FILTER (
               WHERE obligation_kind = 'RECEIVABLE' AND status IN ('OPEN', 'PARTIAL')
                 AND btrim(currency_code) = $3
             ), 0)::text AS ar_outstanding,
             COUNT(*) FILTER (
               WHERE obligation_kind = 'RECEIVABLE' AND status IN ('OPEN', 'PARTIAL')
                 AND btrim(currency_code) <> $3
             )::int AS ar_foreign,
             COUNT(*) FILTER (
               WHERE obligation_kind = 'PAYABLE' AND status IN ('OPEN', 'PARTIAL')
             )::int AS ap_open,
             COALESCE(SUM(outstanding_amount) FILTER (
               WHERE obligation_kind = 'PAYABLE' AND status IN ('OPEN', 'PARTIAL')
                 AND btrim(currency_code) = $3
             ), 0)::text AS ap_outstanding,
             COUNT(*) FILTER (
               WHERE obligation_kind = 'PAYABLE' AND status IN ('OPEN', 'PARTIAL')
                 AND btrim(currency_code) <> $3
             )::int AS ap_foreign,
             COUNT(*) FILTER (
               WHERE status IN ('OPEN', 'PARTIAL') AND due_on IS NOT NULL AND due_on < CURRENT_DATE
             )::int AS overdue,
             COUNT(*) FILTER (
               WHERE status IN ('OPEN', 'PARTIAL') AND due_on IS NULL
             )::int AS undated,
             COUNT(*) FILTER (
               WHERE status IN ('OPEN', 'PARTIAL') AND due_on IS NOT NULL
             )::int AS dated,
             COUNT(*) FILTER (WHERE status IN ('OPEN', 'PARTIAL'))::int AS open_count
           FROM biz.obligation
          WHERE company_id = $1
            AND ($2::uuid IS NULL OR moment_id = $2)`,
          [input.companyId, momentId, currencyCode]
        )
      ).rows[0]
    : null;
  if (obligations) {
    obligations.ar_open = asCount(obligations.ar_open);
    obligations.ar_foreign = asCount(obligations.ar_foreign);
    obligations.ap_open = asCount(obligations.ap_open);
    obligations.ap_foreign = asCount(obligations.ap_foreign);
    obligations.overdue = asCount(obligations.overdue);
    obligations.undated = asCount(obligations.undated);
    obligations.dated = asCount(obligations.dated);
    obligations.open_count = asCount(obligations.open_count);
  }

  const sales = !financeAllowed || !journal
    ? forbiddenMoney('FINANCE_READ_FORBIDDEN')
    : journal.sales_lines === 0 && journal.suspense_sale_lines > 0
      ? moneyFact({
          availability: 'insufficient_data',
          currencyCode,
          reasonCode: 'SALE_REVENUE_UNCLASSIFIED',
        })
      : summedMoney({
          amountRaw: journal.sales_amount,
          evidenceCount: journal.sales_lines,
          currencyCode,
          source: 'journal_line.SALES',
        });

  const expenses = !financeAllowed || !journal
    ? forbiddenMoney('FINANCE_READ_FORBIDDEN')
    : summedMoney({
        amountRaw: journal.expense_amount,
        evidenceCount: journal.expense_lines,
        currencyCode,
        source: 'journal_line.EXPENSE',
      });

  const purchases = !financeAllowed || !journal
    ? forbiddenMoney('FINANCE_READ_FORBIDDEN')
    : journal.purchase_journals === 0
      ? summedMoney({
          amountRaw: '0',
          evidenceCount: 0,
          currencyCode,
          source: 'journal_entry.purchase_documents',
        })
      : journal.purchase_inventory_lines > 0
        ? summedMoney({
            amountRaw: journal.purchase_inventory_amount,
            evidenceCount: journal.purchase_inventory_lines,
            currencyCode,
            source: 'journal_line.INVENTORY',
          })
        : journal.purchase_ap_lines > 0
          ? summedMoney({
              amountRaw: journal.purchase_ap_amount,
              evidenceCount: journal.purchase_ap_lines,
              currencyCode,
              source: 'journal_line.AP',
            })
          : moneyFact({
              availability: 'insufficient_data',
              currencyCode,
              reasonCode: 'PURCHASE_JOURNAL_WITHOUT_CANONICAL_LINES',
            });

  const collections = !financeAllowed || !journal
    ? forbiddenMoney('FINANCE_READ_FORBIDDEN')
    : journal.collection_journals > 0 && journal.collection_cash_lines === 0
      ? moneyFact({
          availability: 'insufficient_data',
          currencyCode,
          reasonCode: 'COLLECTION_WITHOUT_CASH_LINES',
        })
      : summedMoney({
          amountRaw: journal.collection_amount,
          evidenceCount: journal.collection_journals,
          currencyCode,
          source: 'journal_entry.COLLECTION',
        });

  const payments = !financeAllowed || !journal
    ? forbiddenMoney('FINANCE_READ_FORBIDDEN')
    : journal.payment_journals > 0 && journal.payment_cash_lines === 0
      ? moneyFact({
          availability: 'insufficient_data',
          currencyCode,
          reasonCode: 'PAYMENT_WITHOUT_CASH_LINES',
        })
      : summedMoney({
          amountRaw: journal.payment_amount,
          evidenceCount: journal.payment_journals,
          currencyCode,
          source: 'journal_entry.PAYMENT',
        });

  const cashPosition = await resolveCashPosition(client, {
    companyId: input.companyId,
    momentId,
    currencyCode,
    financeAllowed,
    journal,
  });

  const receivables = obligationSlot(obligations, 'ar', currencyCode, financeAllowed);
  const payables = obligationSlot(obligations, 'ap', currencyCode, financeAllowed);

  const attention = financeAllowed && obligations
    ? {
        overdueObligations: overdueSlot(obligations),
        pendingApprovals: await approvalSlot(client, ctx, input.companyId, momentId),
      }
    : {
        overdueObligations: {
          availability: 'forbidden' as FactAvailability,
          count: null,
          openWithoutDueDate: null,
          reasonCode: 'FINANCE_READ_FORBIDDEN',
        },
        pendingApprovals: await approvalSlot(client, ctx, input.companyId, momentId),
      };

  const activity = await activitySlot(client, input.companyId, momentId);
  const gst = gstSlot(journal, currencyCode, financeAllowed);
  const orders = await ordersSlot(client, input.companyId, momentId, inventoryAllowed);
  const stock = await stockSlot(client, input.companyId, momentId, inventoryAllowed);
  const targetBudget = await targetBudgetSlot(client);

  return {
    queryId: 'tradingPulseProjection' as const,
    companyId: input.companyId,
    momentId,
    currencyCode,
    sales,
    purchases,
    expenses,
    receivables,
    payables,
    collections,
    payments,
    cashPosition,
    attention,
    activity,
    gst,
    orders,
    stock,
    targetBudget,
  };
}

async function resolveCashPosition(
  client: PoolClient,
  input: {
    companyId: string;
    momentId: string | null;
    currencyCode: string;
    financeAllowed: boolean;
    journal: JournalFacts | null;
  }
): Promise<MoneyFact & { accountCodes: string[] }> {
  if (!input.financeAllowed || !input.journal) {
    return { ...forbiddenMoney('FINANCE_READ_FORBIDDEN'), accountCodes: [] };
  }

  const enabled = await client.query<{ account_code: string }>(
    `SELECT account_code
       FROM biz.company_account
      WHERE company_id = $1
        AND enabled = TRUE
        AND account_code IN ('CASH', 'BANK')
      ORDER BY account_code`,
    [input.companyId]
  );
  const accountCodes = enabled.rows.map((r) => r.account_code);
  if (accountCodes.length === 0) {
    return {
      ...moneyFact({
        availability: 'unavailable',
        currencyCode: input.currencyCode,
        reasonCode: 'CASH_BANK_ACCOUNT_NOT_ENABLED',
      }),
      accountCodes: [],
    };
  }

  const stored = await client.query<{ column_name: string }>(
    `SELECT column_name
       FROM information_schema.columns
      WHERE table_schema = 'biz'
        AND table_name = 'company_account'
        AND column_name = ANY($1::text[])
      LIMIT 1`,
    [STORED_BALANCE_COLUMNS]
  );
  const column = stored.rows[0]?.column_name;
  if (column && (STORED_BALANCE_COLUMNS as readonly string[]).includes(column)) {
    const summed = await client.query<{ amount: string; n: number }>(
      `SELECT COALESCE(SUM(${column}), 0)::text AS amount,
              COUNT(*)::int AS n
         FROM biz.company_account
        WHERE company_id = $1
          AND enabled = TRUE
          AND account_code IN ('CASH', 'BANK')`,
      [input.companyId]
    );
    const row = summed.rows[0];
    return {
      ...summedMoney({
        amountRaw: row?.amount ?? '0',
        evidenceCount: row?.n ?? 0,
        currencyCode: input.currencyCode,
        source: `company_account.${column}`,
      }),
      accountCodes,
    };
  }

  return {
    ...summedMoney({
      amountRaw: input.journal.cash_amount,
      evidenceCount: input.journal.cash_lines,
      currencyCode: input.currencyCode,
      source: 'posted_journal_lines.CASH_BANK',
      reasonCode: 'COMPANY_ACCOUNT_BALANCE_NOT_STORED',
    }),
    accountCodes,
  };
}

function obligationSlot(
  facts: ObligationFacts | null,
  kind: 'ar' | 'ap',
  currencyCode: string,
  financeAllowed: boolean
) {
  if (!financeAllowed || !facts) {
    return {
      availability: 'forbidden' as FactAvailability,
      openCount: null,
      outstandingAmount: null,
      currencyCode: null,
      overdueCount: null,
      reasonCode: 'FINANCE_READ_FORBIDDEN',
    };
  }
  const openCount = kind === 'ar' ? facts.ar_open : facts.ap_open;
  const foreign = kind === 'ar' ? facts.ar_foreign : facts.ap_foreign;
  const raw = kind === 'ar' ? facts.ar_outstanding : facts.ap_outstanding;
  if (foreign > 0) {
    return {
      availability: 'insufficient_data' as FactAvailability,
      openCount,
      outstandingAmount: null,
      currencyCode,
      overdueCount: null,
      reasonCode: 'MIXED_CURRENCY_OBLIGATIONS',
    };
  }
  const amount = canonicalAmount(raw) ?? '0';
  if (openCount === 0 || amount === '0') {
    return {
      availability: 'zero' as FactAvailability,
      openCount: 0,
      outstandingAmount: '0',
      currencyCode,
      overdueCount: 0,
      reasonCode: null,
    };
  }
  return {
    availability: 'live' as FactAvailability,
    openCount,
    outstandingAmount: amount,
    currencyCode,
    overdueCount: null,
    reasonCode: null,
  };
}

function overdueSlot(facts: ObligationFacts) {
  if (facts.open_count === 0) {
    return {
      availability: 'zero' as FactAvailability,
      count: 0,
      openWithoutDueDate: 0,
      reasonCode: null,
    };
  }
  if (facts.dated === 0) {
    return {
      availability: 'insufficient_data' as FactAvailability,
      count: null,
      openWithoutDueDate: facts.undated,
      reasonCode: 'OPEN_OBLIGATIONS_WITHOUT_DUE_DATE',
    };
  }
  if (facts.overdue === 0) {
    return {
      availability: 'zero' as FactAvailability,
      count: 0,
      openWithoutDueDate: facts.undated,
      reasonCode: null,
    };
  }
  return {
    availability: 'live' as FactAvailability,
    count: facts.overdue,
    openWithoutDueDate: facts.undated,
    reasonCode: null,
  };
}

async function approvalSlot(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  momentId: string | null
) {
  try {
    const items = await listApprovalQueueQuery(client, ctx, companyId, {
      status: 'PENDING',
      momentId,
    });
    return {
      availability: (items.length === 0 ? 'zero' : 'live') as FactAvailability,
      count: items.length,
      items,
      reasonCode: null,
    };
  } catch (err) {
    if (err instanceof AppError && err.httpStatus === 403) {
      return {
        availability: 'forbidden' as FactAvailability,
        count: null,
        items: [],
        reasonCode: 'APPROVAL_QUEUE_FORBIDDEN',
      };
    }
    throw err;
  }
}

async function activitySlot(client: PoolClient, companyId: string, momentId: string | null) {
  const present = await client.query<{ ok: string | null }>(
    `SELECT to_regclass('events.domain_event')::text AS ok`
  );
  if (!present.rows[0]?.ok) {
    return {
      availability: 'unavailable' as FactAvailability,
      items: [],
      reasonCode: 'DOMAIN_EVENT_TABLE_MISSING',
    };
  }
  const rows = await client.query<{
    domain_event_id: string;
    event_name: string;
    occurred_at: Date;
    amount: string | null;
    counterparty: string | null;
  }>(
    `SELECT de.domain_event_id::text,
            de.event_name,
            de.occurred_at,
            COALESCE(
              NULLIF(de.payload->>'grossAmount', ''),
              NULLIF(de.payload->>'amount', '')
            ) AS amount,
            p.display_name AS counterparty
       FROM events.domain_event de
       LEFT JOIN biz.party p
         ON p.company_id = $1
        AND p.party_id::text = de.payload->>'partyId'
      WHERE de.domain_code = 'BUSINESS'
        AND de.scope_type = 'COMPANY'
        AND de.scope_id = $1
        AND ($2::text IS NULL OR de.metadata->>'momentId' = $2)
      ORDER BY de.occurred_at DESC
      LIMIT 15`,
    [companyId, momentId]
  );
  const items = rows.rows.map((row) => ({
    id: row.domain_event_id,
    eventType: row.event_name,
    title: activityTitle(row.event_name),
    counterparty: row.counterparty,
    amount: canonicalAmount(row.amount),
    occurredAt: row.occurred_at.toISOString(),
  }));
  return {
    availability: (items.length === 0 ? 'zero' : 'live') as FactAvailability,
    items,
    reasonCode: null,
  };
}

function activityTitle(eventName: string): string {
  switch (eventName) {
    case 'SaleRecorded':
      return 'Sale recorded';
    case 'ExpenseRecorded':
      return 'Expense recorded';
    case 'MoneyCollected':
      return 'Collection recorded';
    case 'MoneyPaid':
      return 'Payment recorded';
    default:
      return eventName;
  }
}

function gstSlot(journal: JournalFacts | null, currencyCode: string, financeAllowed: boolean) {
  if (!financeAllowed || !journal) {
    return {
      availability: 'forbidden' as FactAvailability,
      outputGst: null,
      inputGst: null,
      netGst: null,
      currencyCode: null,
      reasonCode: 'FINANCE_READ_FORBIDDEN',
    };
  }
  if (journal.tax_lines === 0) {
    return {
      availability: 'unavailable' as FactAvailability,
      outputGst: null,
      inputGst: null,
      netGst: null,
      currencyCode,
      reasonCode: 'NO_POSTED_TAX_JOURNAL_LINES',
    };
  }
  const output = canonicalAmount(journal.output_gst);
  const input = canonicalAmount(journal.input_gst);
  if (output == null || input == null) {
    return {
      availability: 'insufficient_data' as FactAvailability,
      outputGst: null,
      inputGst: null,
      netGst: null,
      currencyCode,
      reasonCode: 'TAX_AMOUNT_UNPARSEABLE',
    };
  }
  const net = canonicalAmount(String(Number(output) - Number(input)));
  const availability: FactAvailability = output === '0' && input === '0' ? 'zero' : 'live';
  return {
    availability,
    outputGst: output,
    inputGst: input,
    netGst: net,
    currencyCode,
    reasonCode: null,
  };
}

async function ordersSlot(
  client: PoolClient,
  companyId: string,
  momentId: string | null,
  inventoryAllowed: boolean
) {
  if (!inventoryAllowed) {
    return {
      availability: 'forbidden' as FactAvailability,
      customerOpenCount: null,
      supplierOpenCount: null,
      customerOrderedQty: null,
      supplierOrderedQty: null,
      customerRemainingQty: null,
      supplierRemainingQty: null,
      pendingDispatchQty: null,
      pendingReceiptQty: null,
      customerDeliveredPct: null,
      supplierReceivedPct: null,
      ratioAvailability: 'forbidden' as FactAvailability,
      reasonCode: 'INVENTORY_READ_FORBIDDEN',
    };
  }
  const present = await client.query<{ ok: string | null }>(
    `SELECT to_regclass('biz.commercial_order')::text AS ok`
  );
  if (!present.rows[0]?.ok) {
    return {
      availability: 'unavailable' as FactAvailability,
      customerOpenCount: null,
      supplierOpenCount: null,
      customerOrderedQty: null,
      supplierOrderedQty: null,
      customerRemainingQty: null,
      supplierRemainingQty: null,
      pendingDispatchQty: null,
      pendingReceiptQty: null,
      customerDeliveredPct: null,
      supplierReceivedPct: null,
      ratioAvailability: 'unavailable' as FactAvailability,
      reasonCode: 'NO_ORDER_TABLE',
    };
  }
  const counts = await client.query<{
    customer_open: number;
    supplier_open: number;
    customer_ordered: string;
    customer_delivered: string;
    customer_dispatched: string;
    supplier_ordered: string;
    supplier_received: string;
  }>(
    `SELECT
       COUNT(DISTINCT o.order_id) FILTER (
         WHERE o.order_side = 'CUSTOMER' AND o.status NOT IN ('CLOSED', 'CANCELLED')
       )::int AS customer_open,
       COUNT(DISTINCT o.order_id) FILTER (
         WHERE o.order_side = 'SUPPLIER' AND o.status NOT IN ('CLOSED', 'CANCELLED')
       )::int AS supplier_open,
       COALESCE(SUM(ol.ordered_qty) FILTER (WHERE o.order_side = 'CUSTOMER'), 0)::text AS customer_ordered,
       COALESCE(SUM(ol.delivered_qty) FILTER (WHERE o.order_side = 'CUSTOMER'), 0)::text AS customer_delivered,
       COALESCE(SUM(ol.dispatched_qty) FILTER (WHERE o.order_side = 'CUSTOMER'), 0)::text AS customer_dispatched,
       COALESCE(SUM(ol.ordered_qty) FILTER (WHERE o.order_side = 'SUPPLIER'), 0)::text AS supplier_ordered,
       COALESCE(SUM(ol.received_qty) FILTER (WHERE o.order_side = 'SUPPLIER'), 0)::text AS supplier_received
     FROM biz.commercial_order o
     LEFT JOIN biz.order_line ol ON ol.order_id = o.order_id AND ol.company_id = o.company_id
    WHERE o.company_id = $1
      AND ($2::uuid IS NULL OR o.moment_id = $2)`,
    [companyId, momentId]
  );
  const row = counts.rows[0];
  const customerOpen = asCount(row?.customer_open);
  const supplierOpen = asCount(row?.supplier_open);
  const customerOrdered = canonicalAmount(row?.customer_ordered) ?? '0';
  const supplierOrdered = canonicalAmount(row?.supplier_ordered) ?? '0';
  const customerDispatched = Number(row?.customer_dispatched ?? '0');
  const customerDelivered = Number(row?.customer_delivered ?? '0');
  const supplierReceived = Number(row?.supplier_received ?? '0');
  const customerRemaining = Math.max(0, Number(customerOrdered) - Math.max(customerDispatched, customerDelivered));
  const supplierRemaining = Math.max(0, Number(supplierOrdered) - supplierReceived);
  const customerRatio = ratioPct(row?.customer_delivered, row?.customer_ordered);
  const supplierRatio = ratioPct(row?.supplier_received, row?.supplier_ordered);
  const openTotal = customerOpen + supplierOpen;
  return {
    availability: (openTotal === 0 ? 'zero' : 'live') as FactAvailability,
    customerOpenCount: customerOpen,
    supplierOpenCount: supplierOpen,
    customerOrderedQty: customerOrdered,
    supplierOrderedQty: supplierOrdered,
    customerRemainingQty: String(customerRemaining),
    supplierRemainingQty: String(supplierRemaining),
    pendingDispatchQty: String(customerRemaining),
    pendingReceiptQty: String(supplierRemaining),
    customerDeliveredPct: customerRatio.pct,
    supplierReceivedPct: supplierRatio.pct,
    ratioAvailability: customerRatio.availability,
    reasonCode: null,
  };
}

function ratioPct(partRaw: string | undefined, wholeRaw: string | undefined): {
  pct: number | null;
  availability: FactAvailability;
} {
  const whole = Number(wholeRaw ?? '0');
  const part = Number(partRaw ?? '0');
  if (!Number.isFinite(whole) || !Number.isFinite(part) || whole <= 0) {
    return { pct: null, availability: 'insufficient_data' };
  }
  const pct = Math.round((part / whole) * 100);
  return { pct, availability: pct === 0 ? 'zero' : 'live' };
}

async function stockSlot(
  client: PoolClient,
  companyId: string,
  momentId: string | null,
  inventoryAllowed: boolean
) {
  if (!inventoryAllowed) {
    return {
      availability: 'forbidden' as FactAvailability,
      onHandQty: null,
      openingStockRecorded: null,
      receivedUnits: null,
      dispatchedUnits: null,
      reasonCode: 'INVENTORY_READ_FORBIDDEN',
    };
  }
  const present = await client.query<{ balance: string | null; movement: string | null }>(
    `SELECT to_regclass('biz.inventory_balance')::text AS balance,
            to_regclass('biz.inventory_movement')::text AS movement`
  );
  if (!present.rows[0]?.balance) {
    return {
      availability: 'unavailable' as FactAvailability,
      onHandQty: null,
      openingStockRecorded: null,
      receivedUnits: null,
      dispatchedUnits: null,
      reasonCode: 'NO_STOCK_BALANCE_TABLE',
    };
  }
  const balance = await client.query<{ on_hand: string; n: number }>(
    `SELECT COALESCE(SUM(on_hand_qty), 0)::text AS on_hand,
            COUNT(*)::int AS n
       FROM biz.inventory_balance
      WHERE company_id = $1
        AND ($2::uuid IS NULL OR moment_id = $2)`,
    [companyId, momentId]
  );
  let openingStockRecorded: boolean | null = null;
  if (present.rows[0]?.movement) {
    const opening = await client.query<{ n: number }>(
      `SELECT COUNT(*)::int AS n
         FROM biz.inventory_movement
        WHERE company_id = $1
          AND movement_type = 'OPENING'
          AND ($2::uuid IS NULL OR moment_id = $2)`,
      [companyId, momentId]
    );
    openingStockRecorded = asCount(opening.rows[0]?.n) > 0;
  }
  const onHand = canonicalAmount(balance.rows[0]?.on_hand) ?? '0';
  const rows = asCount(balance.rows[0]?.n);
  return {
    availability: (rows === 0 || onHand === '0' ? 'zero' : 'live') as FactAvailability,
    onHandQty: onHand,
    openingStockRecorded,
    receivedUnits: null,
    dispatchedUnits: null,
    reasonCode: 'FLOW_UNITS_NOT_A_STORED_PROJECTION',
  };
}

async function targetBudgetSlot(client: PoolClient) {
  const present = await client.query<{ ok: boolean }>(
    `SELECT (
       to_regclass('biz.sales_target') IS NOT NULL
       OR to_regclass('biz.spend_budget') IS NOT NULL
       OR to_regclass('biz.period_budget') IS NOT NULL
       OR to_regclass('biz.target_budget') IS NOT NULL
     ) AS ok`
  );
  if (!present.rows[0]?.ok) {
    return {
      availability: 'unavailable' as FactAvailability,
      targetAmount: null,
      budgetAmount: null,
      reasonCode: 'NO_TARGET_BUDGET_TABLE',
    };
  }
  return {
    availability: 'insufficient_data' as FactAvailability,
    targetAmount: null,
    budgetAmount: null,
    reasonCode: 'TARGET_BUDGET_TABLE_UNMAPPED',
  };
}
