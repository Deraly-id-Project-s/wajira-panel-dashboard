import type {
  CashFlowExportParams,
  CashFlowFilterParams,
  CashFlowItemResponse,
  CashFlowListResponse,
  CashFlowListResult,
  CashFlowPayload,
  CashFlowStats,
  KasHarian,
} from '@/@types/kas-harian.types';
import { apiClient } from '@/lib/api/client';
import { ApiResponseError, ensureSuccess, mapLaravelPaginationMeta, type LaravelApiResponse } from '@/lib/api/response';
import { downloadFileFromResponse, extractBlobErrorMessage } from '@/utils/download';

const BASE_PATH = '/wapi/finance/cash-flow';

const toNumber = (value: unknown): number => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toBoolean = (value: unknown): boolean => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') return value === '1' || value.toLowerCase() === 'true';
  return false;
};

/**
 * Check whether marking a cash flow as paid is blocked due to an unpaid linked liability.
 */
export const isKasHarianMarkPaidBlocked = (
  item?: {
    flow_type?: string | null;
    has_liability?: boolean;
    cash_liability?: { is_paid?: boolean } | null;
  } | null,
): boolean =>
  item?.flow_type === 'liability_payment' &&
  Boolean(item?.has_liability) &&
  item?.cash_liability?.is_paid === false;

export const getKasHarianPaymentDate = (item: {
  date: string;
  last_payment_at?: string | null;
  unit_transaction_billing?: { last_payment_at?: string } | null;
  goods_transaction_billing?: { last_payment_at?: string } | null;
}): string => {
  return (
    item.last_payment_at?.trim() ||
    item.unit_transaction_billing?.last_payment_at?.trim() ||
    item.goods_transaction_billing?.last_payment_at?.trim() ||
    item.date
  );
};

export const KAS_HARIAN_MONTHS = [
  { value: 'all', label: 'Semua Bulan' },
  { value: '1', label: 'Januari' },
  { value: '2', label: 'Februari' },
  { value: '3', label: 'Maret' },
  { value: '4', label: 'April' },
  { value: '5', label: 'Mei' },
  { value: '6', label: 'Juni' },
  { value: '7', label: 'Juli' },
  { value: '8', label: 'Agustus' },
  { value: '9', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
] as const;

export const getKasHarianEffectiveDate = (item: {
  date?: string | null;
  last_payment_at?: string | null;
}): Date | null => {
  const rawDate = item?.last_payment_at?.trim() || item?.date?.trim();
  if (!rawDate) return null;
  const parsed = new Date(rawDate);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const filterKasHarianByMonth = <T extends { date?: string | null; last_payment_at?: string | null }>(
  items: T[],
  selectedMonth?: string | null
): T[] => {
  if (!selectedMonth || selectedMonth === 'all') return items;
  const monthNumber = Number(selectedMonth);
  if (!Number.isInteger(monthNumber) || monthNumber < 1 || monthNumber > 12) {
    return items;
  }

  return items.filter((item) => {
    const d = getKasHarianEffectiveDate(item);
    if (!d) return false;
    return d.getMonth() + 1 === monthNumber;
  });
};

export const sortKasHarianByMonthDescDayAsc = <
  T extends { date?: string | null; last_payment_at?: string | null; id?: number | string }
>(
  a: T,
  b: T,
  direction: 'asc' | 'desc' = 'desc'
): number => {
  const da = getKasHarianEffectiveDate(a);
  const db = getKasHarianEffectiveDate(b);

  if (!da && !db) return 0;
  if (!da) return 1;
  if (!db) return -1;

  // Year descending (latest year first for 'desc')
  const yearDiff = db.getFullYear() - da.getFullYear();
  if (yearDiff !== 0) {
    return direction === 'asc' ? -yearDiff : yearDiff;
  }

  // Month descending (largest month first for 'desc': Bulan 12 down to Bulan 1)
  const monthDiff = db.getMonth() - da.getMonth();
  if (monthDiff !== 0) {
    return direction === 'asc' ? -monthDiff : monthDiff;
  }

  // Tanggal termuda / Day ascending (earliest day first for 'desc': Day 1 up to Day 31)
  const dayDiff = da.getDate() - db.getDate();
  if (dayDiff !== 0) {
    return direction === 'asc' ? -dayDiff : dayDiff;
  }

  // Same day: chronological by time
  const timeDiff = da.getTime() - db.getTime();
  if (timeDiff !== 0) {
    return direction === 'asc' ? -timeDiff : timeDiff;
  }

  // Stable fallback by id if available
  const idA = Number(a.id ?? 0);
  const idB = Number(b.id ?? 0);
  if (!Number.isNaN(idA) && !Number.isNaN(idB) && idA !== idB) {
    return direction === 'asc' ? idA - idB : idB - idA;
  }

  return 0;
};

const normalizeCashFlow = (payload: Partial<KasHarian>): KasHarian => ({
  id: toNumber(payload.id),
  uuid: payload.uuid,
  company_id: toNumber(payload.company_id),
  flow_type: payload.flow_type ? String(payload.flow_type) : 'normal',
  has_liability: payload.has_liability !== undefined ? toBoolean(payload.has_liability) : false,
  due_date: payload.due_date ?? payload.cash_liability?.due_date ?? null,
  liability_category: payload.liability_category ?? payload.cash_liability?.liability_category ?? null,
  cash_liability_id: payload.cash_liability_id !== undefined && payload.cash_liability_id !== null ? toNumber(payload.cash_liability_id) : null,
  cash_liability: payload.cash_liability
    ? {
        id: toNumber(payload.cash_liability.id),
        uuid: payload.cash_liability.uuid,
        code: String(payload.cash_liability.code ?? '-'),
        cash_flow_id: toNumber(payload.cash_liability.cash_flow_id),
        liability_category: payload.cash_liability.liability_category ?? null,
        liability_category_label: payload.cash_liability.liability_category_label ?? null,
        last_payment_at: payload.cash_liability.last_payment_at ?? null,
        due_date: payload.cash_liability.due_date ?? null,
        is_paid: toBoolean(payload.cash_liability.is_paid),
        created_at: payload.cash_liability.created_at ?? '',
        updated_at: payload.cash_liability.updated_at ?? '',
      }
    : null,
  liability_reference: payload.liability_reference
    ? {
        id: toNumber(payload.liability_reference.id),
        uuid: payload.liability_reference.uuid,
        code: String(payload.liability_reference.code ?? '-'),
        cash_flow_id: toNumber(payload.liability_reference.cash_flow_id),
        last_payment_at: payload.liability_reference.last_payment_at ?? null,
        due_date: payload.liability_reference.due_date ?? null,
        is_paid: toBoolean(payload.liability_reference.is_paid),
        created_at: payload.liability_reference.created_at ?? '',
        updated_at: payload.liability_reference.updated_at ?? '',
      }
    : null,
  cash_id: payload.cash_id == null ? null : toNumber(payload.cash_id),
  account_id: payload.account_id == null ? null : toNumber(payload.account_id),
  unit_transaction_billing_id: payload.unit_transaction_billing_id
    ? toNumber(payload.unit_transaction_billing_id)
    : (payload.unit_transaction_billing?.id ? toNumber(payload.unit_transaction_billing.id) : null),
  sparepart_transaction_billing_id: payload.sparepart_transaction_billing_id
    ? toNumber(payload.sparepart_transaction_billing_id)
    : null,
  goods_transaction_billing_id: payload.goods_transaction_billing_id
    ? toNumber(payload.goods_transaction_billing_id)
    : (payload.goods_transaction_billing?.id ? toNumber(payload.goods_transaction_billing.id) : null),
  driver_cash_advance_billing_id: payload.driver_cash_advance_billing_id
    ? toNumber(payload.driver_cash_advance_billing_id)
    : null,
  do_invoice_billing_id: payload.do_invoice_billing_id
    ? toNumber(payload.do_invoice_billing_id)
    : null,
  cash_flow_type: payload.cash_flow_type ?? '',
  code: payload.code ?? '-',
  date: payload.date ?? '',
  note: payload.note ?? '',
  amount: toNumber(payload.amount),
  debet: toNumber(payload.debet),
  debet_usd: toNumber(payload.debet_usd),
  debet_total: toNumber(payload.debet_total),
  credit_total: toNumber(payload.credit_total),
  debet_usd_total: toNumber(payload.debet_usd_total),
  credit_usd_total: toNumber(payload.credit_usd_total),
  debet_original: toNumber(payload.debet_original),
  debet_usd_original: toNumber(payload.debet_usd_original),
  credit: toNumber(payload.credit),
  credit_usd: toNumber(payload.credit_usd),
  credit_original: toNumber(payload.credit_original),
  credit_usd_original: toNumber(payload.credit_usd_original),
  payment_proof: payload.payment_proof ?? null,
  is_paid: toBoolean(payload.is_paid),
  is_posted: payload.is_posted !== undefined ? toBoolean(payload.is_posted) : undefined,
  is_valid: payload.is_valid !== undefined ? toBoolean(payload.is_valid) : undefined,
  is_update_request: payload.is_update_request !== undefined ? toBoolean(payload.is_update_request) : false,
  is_update_approve: payload.is_update_approve !== undefined
    ? toBoolean(payload.is_update_approve)
    : (payload.is_approve_update !== undefined ? toBoolean(payload.is_approve_update) : false),
  is_usd_transaction: payload.is_usd_transaction !== undefined && payload.is_usd_transaction !== null
    ? toBoolean(payload.is_usd_transaction)
    : Boolean(
        toNumber(payload.debet_usd_total) > 0 ||
        toNumber(payload.credit_usd_total) > 0 ||
        toNumber(payload.grand_total_usd) > 0 ||
        toNumber(payload.remaining_payment_usd) > 0 ||
        toNumber(payload.debet_usd) > 0 ||
        toNumber(payload.credit_usd) > 0 ||
        (payload.cash_flow_cashes ?? []).some((c) => (c.cash?.currency_type || '').toLowerCase() === 'usd')
      ),
  is_ballanced: (payload as any).is_ballanced !== undefined
    ? toBoolean((payload as any).is_ballanced)
    : (payload.is_balanced !== undefined ? toBoolean(payload.is_balanced) : undefined),
  is_balanced: payload.is_balanced !== undefined
    ? toBoolean(payload.is_balanced)
    : ((payload as any).is_ballanced !== undefined ? toBoolean((payload as any).is_ballanced) : undefined),
  created_at: payload.created_at ?? '',
  updated_at: payload.updated_at ?? '',
  last_payment_at: payload.last_payment_at || payload.unit_transaction_billing?.last_payment_at || payload.goods_transaction_billing?.last_payment_at || null,
  cash_position: payload.cash_position
    ? {
        debet_idr_total: toNumber(payload.cash_position.debet_idr_total ?? payload.cash_position.by_currency?.idr?.debet_total),
        credit_idr_total: toNumber(payload.cash_position.credit_idr_total ?? payload.cash_position.by_currency?.idr?.credit_total),
        debet_usd_total: toNumber(payload.cash_position.debet_usd_total ?? payload.cash_position.by_currency?.usd?.debet_total),
        credit_usd_total: toNumber(payload.cash_position.credit_usd_total ?? payload.cash_position.by_currency?.usd?.credit_total),
        by_currency: payload.cash_position.by_currency
          ? Object.fromEntries(
              Object.entries(payload.cash_position.by_currency).map(([key, entry]) => [
                key.toLowerCase(),
                {
                  currency_type: String(entry.currency_type ?? key).toLowerCase(),
                  currency_symbol: entry.currency_symbol ?? null,
                  currency_label: entry.currency_label ?? undefined,
                  debet_total: toNumber(entry.debet_total),
                  credit_total: toNumber(entry.credit_total),
                  debet_original_total: toNumber(entry.debet_original_total),
                  credit_original_total: toNumber(entry.credit_original_total),
                  net_total: toNumber(entry.net_total),
                },
              ]),
            )
          : undefined,
        currencies: Array.isArray(payload.cash_position.currencies)
          ? payload.cash_position.currencies.map((entry) => ({
              currency_type: String(entry.currency_type ?? '').toLowerCase(),
              currency_symbol: entry.currency_symbol ?? null,
              currency_label: entry.currency_label ?? undefined,
              debet_total: toNumber(entry.debet_total),
              credit_total: toNumber(entry.credit_total),
              debet_original_total: toNumber(entry.debet_original_total),
              credit_original_total: toNumber(entry.credit_original_total),
              net_total: toNumber(entry.net_total),
            }))
          : undefined,
        totals: payload.cash_position.totals
          ? {
              debet_idr_equivalent: toNumber(payload.cash_position.totals.debet_idr_equivalent),
              credit_idr_equivalent: toNumber(payload.cash_position.totals.credit_idr_equivalent),
              net_idr_equivalent: toNumber(payload.cash_position.totals.net_idr_equivalent),
            }
          : undefined,
      }
    : null,
  cash_summaries: (payload.cash_summaries ?? []).map((cs) => ({
    cash_id: toNumber(cs.cash_id),
    cash: cs.cash
      ? {
          id: toNumber(cs.cash.id),
          uuid: cs.cash.uuid,
          code: cs.cash.code ?? '-',
          description: cs.cash.description ?? '-',
          type: cs.cash.type ?? '-',
          currency_type: cs.cash.currency_type ?? 'idr',
          currency_symbol: cs.cash.currency_symbol ?? null,
          cash_name: cs.cash.cash_name ?? cs.cash.code ?? '-',
          company_id: cs.cash.company_id ? toNumber(cs.cash.company_id) : undefined,
        }
      : null,
    debet_total: toNumber(cs.debet_total),
    credit_total: toNumber(cs.credit_total),
    debet_usd_total: toNumber(cs.debet_usd_total),
    credit_usd_total: toNumber(cs.credit_usd_total),
  })),
  cash_flow_cashes: (payload.cash_flow_cashes ?? []).map((cfc) => ({
    id: toNumber(cfc.id),
    cash_flow_id: toNumber(cfc.cash_flow_id),
    cash_id: toNumber(cfc.cash_id),
    amount: toNumber(cfc.amount),
    amount_original: toNumber(cfc.amount_original),
    conversion_amount: cfc.conversion_amount !== undefined && cfc.conversion_amount !== null ? toNumber(cfc.conversion_amount) : undefined,
    type: String(cfc.type ?? ''),
    created_at: cfc.created_at ?? '',
    updated_at: cfc.updated_at ?? '',
    cash: cfc.cash
      ? {
          id: toNumber(cfc.cash.id),
          uuid: cfc.cash.uuid,
          company_id: cfc.cash.company_id ? toNumber(cfc.cash.company_id) : undefined,
          currency_type: cfc.cash.currency_type ?? 'idr',
          currency_symbol: cfc.cash.currency_symbol ?? null,
          cash_name: cfc.cash.cash_name ?? cfc.cash.code ?? '-',
          type: cfc.cash.type ?? '-',
          code: cfc.cash.code ?? '-',
        }
      : null,
  })),
  cash: payload.cash
    ? {
        id: toNumber(payload.cash.id),
        uuid: payload.cash.uuid,
        code: payload.cash.code ?? '-',
        description: payload.cash.description ?? '-',
        type: payload.cash.type ?? '-',
      }
    : null,
  account: payload.account
    ? {
        id: toNumber(payload.account.id),
        uuid: payload.account.uuid,
        code: payload.account.code ?? '-',
        name: payload.account.name ?? '-',
        description: payload.account.description ?? null,
      }
    : null,
  company: {
    id: toNumber(payload.company?.id),
    uuid: payload.company?.uuid,
    name: payload.company?.name ?? '-',
  },
  finance_billings: (payload.finance_billings ?? []).map((fb) => ({
    id: toNumber(fb.id),
    uuid: fb.uuid,
    cash_flow_id: toNumber(fb.cash_flow_id),
    account_id: toNumber(fb.account_id),
    type: fb.type ? String(fb.type).toLowerCase() : (fb.account?.type ? String(fb.account.type).toLowerCase() : undefined),
    amount: toNumber(fb.amount),
    amount_original: toNumber(fb.amount_original),
    payment_proof: fb.payment_proof ?? null,
    payment_at: fb.payment_at ?? '',
    note: fb.note ?? '',
    created_at: fb.created_at ?? '',
    updated_at: fb.updated_at ?? '',
    account: fb.account
      ? {
          id: toNumber(fb.account.id),
          uuid: fb.account.uuid,
          code: fb.account.code ?? '-',
          name: fb.account.name ?? '-',
          type: fb.account.type ?? '',
        }
      : null,
    remaining_payment: fb.remaining_payment !== undefined ? toNumber(fb.remaining_payment) : undefined,
    remaining_payment_usd: fb.remaining_payment_usd !== undefined ? toNumber(fb.remaining_payment_usd) : undefined,
    dual_remaining_payment: fb.dual_remaining_payment !== undefined ? toNumber(fb.dual_remaining_payment) : undefined,
    dual_remaining_payment_usd: fb.dual_remaining_payment_usd !== undefined ? toNumber(fb.dual_remaining_payment_usd) : undefined,
  })),
  grand_total: toNumber(payload.grand_total),
  grand_total_usd: toNumber(payload.grand_total_usd),
  invoice_number: payload.invoice_number ?? null,
  ...(() => {
    const rawRemaining = payload.remaining_payment as any;
    const isStructuredRemaining = Boolean(rawRemaining && typeof rawRemaining === 'object');
    const remainingSummary = isStructuredRemaining
      ? {
          by_currency: rawRemaining.by_currency
            ? Object.fromEntries(
                Object.entries(rawRemaining.by_currency as Record<string, any>).map(([key, entry]) => [
                  key.toLowerCase(),
                  {
                    currency_type: String(entry?.currency_type ?? key).toLowerCase(),
                    currency_symbol: entry?.currency_symbol ?? null,
                    currency_label: entry?.currency_label ?? undefined,
                    expected_amount: toNumber(entry?.expected_amount),
                    expected_original: toNumber(entry?.expected_original),
                    paid_amount: toNumber(entry?.paid_amount),
                    paid_original: toNumber(entry?.paid_original),
                    remaining_amount: toNumber(entry?.remaining_amount),
                    dual_paid_amount: toNumber(entry?.dual_paid_amount),
                    dual_remaining_amount: toNumber(entry?.dual_remaining_amount),
                  },
                ]),
              )
            : undefined,
          currencies: Array.isArray(rawRemaining.currencies)
            ? rawRemaining.currencies.map((entry: any) => ({
                currency_type: String(entry?.currency_type ?? '').toLowerCase(),
                currency_symbol: entry?.currency_symbol ?? null,
                currency_label: entry?.currency_label ?? undefined,
                expected_amount: toNumber(entry?.expected_amount),
                expected_original: toNumber(entry?.expected_original),
                paid_amount: toNumber(entry?.paid_amount),
                paid_original: toNumber(entry?.paid_original),
                remaining_amount: toNumber(entry?.remaining_amount),
                dual_paid_amount: toNumber(entry?.dual_paid_amount),
                dual_remaining_amount: toNumber(entry?.dual_remaining_amount),
              }))
            : undefined,
          totals: rawRemaining.totals
            ? {
                expected_idr_equivalent: toNumber(rawRemaining.totals.expected_idr_equivalent),
                paid_idr_equivalent: toNumber(rawRemaining.totals.paid_idr_equivalent),
                remaining_idr_equivalent: toNumber(rawRemaining.totals.remaining_idr_equivalent),
              }
            : undefined,
        }
      : null;

    return {
      remaining_payment: isStructuredRemaining
        ? toNumber((payload as any).remaining_payment_idr ?? rawRemaining.by_currency?.idr?.remaining_amount)
        : toNumber(rawRemaining),
      remaining_payment_usd: isStructuredRemaining
        ? toNumber(payload.remaining_payment_usd ?? rawRemaining.by_currency?.usd?.remaining_amount)
        : toNumber(payload.remaining_payment_usd),
      remaining_payment_summary: remainingSummary,
    };
  })(),
  dual_remaining_payment: toNumber(payload.dual_remaining_payment),
  dual_remaining_payment_usd: toNumber(payload.dual_remaining_payment_usd),
  unit_transaction_billing: payload.unit_transaction_billing
    ? {
        id: toNumber(payload.unit_transaction_billing.id),
        uuid: payload.unit_transaction_billing.uuid,
        unit_transaction_id: toNumber(payload.unit_transaction_billing.unit_transaction_id),
        grand_total: toNumber(payload.unit_transaction_billing.grand_total),
        last_payment_at: payload.unit_transaction_billing.last_payment_at ?? '',
        is_paid: toBoolean(payload.unit_transaction_billing.is_paid),
        is_valid: toBoolean(payload.unit_transaction_billing.is_valid),
        created_at: payload.unit_transaction_billing.created_at ?? '',
        updated_at: payload.unit_transaction_billing.updated_at ?? '',
        unit_transaction: payload.unit_transaction_billing.unit_transaction
          ? {
              id: toNumber(payload.unit_transaction_billing.unit_transaction.id),
              code: payload.unit_transaction_billing.unit_transaction.code ?? '',
              dpp_total: toNumber(payload.unit_transaction_billing.unit_transaction.dpp_total),
              ppn_total: toNumber(payload.unit_transaction_billing.unit_transaction.ppn_total),
              expedition_total: toNumber(payload.unit_transaction_billing.unit_transaction.expedition_total),
              bbn_price_total: toNumber(payload.unit_transaction_billing.unit_transaction.bbn_price_total),
              other_fee_total: toNumber(payload.unit_transaction_billing.unit_transaction.other_fee_total),
              has_warehouse_activity: toBoolean(payload.unit_transaction_billing.unit_transaction.has_warehouse_activity),
              has_refund_transaction: toBoolean(payload.unit_transaction_billing.unit_transaction.has_refund_transaction),
              expedition_fee_total: toNumber(
                payload.unit_transaction_billing.unit_transaction.expedition_fee_total ??
                payload.unit_transaction_billing.unit_transaction.expedition_total
              ),
              unit_transaction_usd_costs: (payload.unit_transaction_billing.unit_transaction.unit_transaction_usd_costs ?? []).map((c) => ({
                id: toNumber(c.id),
                unit_transaction_item_id: c.unit_transaction_item_id ? toNumber(c.unit_transaction_item_id) : undefined,
                cost_type: String(c.cost_type || ''),
                amount: toNumber(c.amount),
                note: c.note ?? '',
                created_at: c.created_at ?? '',
                updated_at: c.updated_at ?? '',
              })),
            }
          : null,
      }
    : null,
  goods_transaction_billing: payload.goods_transaction_billing
    ? {
        id: toNumber(payload.goods_transaction_billing.id),
        uuid: payload.goods_transaction_billing.uuid,
        goods_transaction_id: toNumber(payload.goods_transaction_billing.goods_transaction_id),
        grand_total: toNumber(payload.goods_transaction_billing.grand_total),
        last_payment_at: payload.goods_transaction_billing.last_payment_at ?? '',
        is_paid: toBoolean(payload.goods_transaction_billing.is_paid),
        is_valid: toBoolean(payload.goods_transaction_billing.is_valid),
        created_at: payload.goods_transaction_billing.created_at ?? '',
        updated_at: payload.goods_transaction_billing.updated_at ?? '',
      }
    : null,
  transaction_flows: (() => {
    const rawList = Array.isArray((payload as any).transaction_flows)
      ? (payload as any).transaction_flows
      : (payload as any).transaction_flow
      ? [(payload as any).transaction_flow]
      : [];
    return rawList.map((tf: any) => ({
      id: toNumber(tf.id),
      code: tf.code ?? null,
      name: tf.name ?? null,
      transaction_date: tf.transaction_date ?? null,
      bank_usd_debit: toNumber(tf.bank_usd_debit),
      bank_usd_credit: toNumber(tf.bank_usd_credit),
      bank_idr_debit: toNumber(tf.bank_idr_debit),
      bank_idr_credit: toNumber(tf.bank_idr_credit),
      cash_idr_debit: toNumber(tf.cash_idr_debit),
      cash_idr_credit: toNumber(tf.cash_idr_credit),
      has_update_request: tf.has_update_request !== undefined ? toBoolean(tf.has_update_request) : undefined,
    }));
  })(),
  unit_transaction: (() => {
    const ut = (payload as any).unit_transaction;
    if (!ut || typeof ut !== 'object') return null;
    return {
      id: toNumber(ut.id),
      uuid: ut.uuid,
      code: ut.code ?? '-',
      type: ut.type ?? 'purchase',
      is_usd_transaction: toBoolean(ut.is_usd_transaction),
      is_refunded: ut.is_refunded !== undefined ? toBoolean(ut.is_refunded) : false,
      person: ut.person
        ? {
            id: toNumber(ut.person.id),
            uuid: ut.person.uuid,
            code: ut.person.code ?? '',
            name: ut.person.name ?? '-',
            type: ut.person.type ?? '',
          }
        : null,
      warehouse: ut.warehouse
        ? {
            id: toNumber(ut.warehouse.id),
            uuid: ut.warehouse.uuid,
            name: ut.warehouse.name ?? '-',
          }
        : null,
      total_dpp: toNumber(ut.total_dpp ?? ut.dpp_total),
      total_ppn: toNumber(ut.total_ppn ?? ut.ppn_total),
      total_hpp: toNumber(ut.total_hpp),
      total_bbn: toNumber(ut.total_bbn ?? ut.bbn_price_total),
      total_expedition_fee: toNumber(ut.total_expedition_fee ?? ut.expedition_total),
      total_other_fee: toNumber(ut.total_other_fee ?? ut.other_fee_total),
      total_operational_fee: toNumber(ut.total_operational_fee ?? ut.total_fee ?? ut.total_fees),
      total_fee: toNumber(ut.total_fee ?? ut.total_operational_fee ?? ut.total_fees),
      total_purchase: toNumber(ut.total_purchase),
      total_discount: toNumber(ut.total_discount),
      total_bruto: toNumber(ut.total_bruto ?? ut.bruto_total),
      total_purchase_after_discount: toNumber(ut.total_purchase_after_discount),
      total_fee_after_discount: toNumber(ut.total_fee_after_discount ?? ut.total_netto),
      total_netto: toNumber(ut.total_netto ?? ut.total_fee_after_discount),
      total_usd_cost: toNumber(ut.total_usd_cost),
      unit_transaction_items: Array.isArray(ut.unit_transaction_items)
        ? ut.unit_transaction_items.map((item: any) => ({
            id: toNumber(item.id),
            unit_type_id: toNumber(item.unit_type_id),
            qty: toNumber(item.qty ?? item.qty_total),
            qty_total: toNumber(item.qty_total ?? item.qty),
            price: toNumber(item.price),
            price_discount: toNumber(item.price_discount),
            bbn_price: toNumber(item.bbn_price),
            expedition_fee: toNumber(item.expedition_fee),
            other_fee: toNumber(item.other_fee),
            total_fee: toNumber(item.total_fee),
            dpp_total: toNumber(item.dpp_total ?? item.dpp_total_price),
            ppn_total: toNumber(item.ppn_total ?? item.ppn_total_price),
            hpp_total_price: toNumber(item.hpp_total_price),
            sub_total: toNumber(item.sub_total ?? item.price_total),
            unit_type: item.unit_type
              ? {
                  id: toNumber(item.unit_type.id),
                  code: item.unit_type.code ?? '-',
                  name: item.unit_type.name ?? '-',
                  unit_type: item.unit_type.unit_type ?? '-',
                  unit_model: item.unit_type.unit_model ?? '-',
                  brand: item.unit_type.brand
                    ? {
                        id: toNumber(item.unit_type.brand.id),
                        uuid: item.unit_type.brand.uuid,
                        name: item.unit_type.brand.name ?? '-',
                      }
                    : null,
                }
              : null,
          }))
        : [],
    };
  })(),
});

const toSuccessPayload = <T>(payload: { status: boolean; message?: string; errors: Record<string, string[]> | null; data: T }) =>
  ({
    ...payload,
    errors: payload.errors ?? undefined,
  }) as unknown as LaravelApiResponse<T>;

const buildCashFlowFormData = (payload: CashFlowPayload) => {
  const formData = new FormData();
  formData.append('company_id', String(payload.company_id));
  if (payload.cash_id !== undefined && payload.cash_id !== null && payload.cash_id > 0) {
    formData.append('cash_id', String(payload.cash_id));
  }
  if (payload.account_id !== undefined && payload.account_id !== null) {
    formData.append('account_id', String(payload.account_id));
  }
  formData.append('date', payload.date);
  formData.append('note', payload.note);
  if ((payload.debet ?? 0) > 0) {
    formData.append('debet', String(payload.debet));
  }
  if ((payload.debet_usd ?? 0) > 0) {
    formData.append('debet_usd', String(payload.debet_usd));
  }
  if ((payload.credit ?? 0) > 0) {
    formData.append('credit', String(payload.credit));
  }
  if ((payload.credit_usd ?? 0) > 0) {
    formData.append('credit_usd', String(payload.credit_usd));
  }
  if (payload.payment_proof) {
    formData.append('payment_proof', payload.payment_proof);
  }
  if (payload.is_paid !== undefined && payload.is_paid !== null) {
    const isPaidBool = payload.is_paid === true || String(payload.is_paid).toLowerCase() === 'true' || String(payload.is_paid) === '1';
    formData.append('is_paid', isPaidBool ? 'true' : 'false');
  }
  if (payload.is_posted !== undefined && payload.is_posted !== null) {
    const isPostedBool = payload.is_posted === true || String(payload.is_posted).toLowerCase() === 'true' || String(payload.is_posted) === '1';
    formData.append('is_posted', isPostedBool ? 'true' : 'false');
  }
  if (payload.is_usd_transaction !== undefined && payload.is_usd_transaction !== null) {
    const isUsdBool = payload.is_usd_transaction === true || String(payload.is_usd_transaction).toLowerCase() === 'true' || String(payload.is_usd_transaction) === '1';
    formData.append('is_usd_transaction', isUsdBool ? 'true' : 'false');
  }
  if (payload.is_update_request !== undefined) {
    formData.append('is_update_request', payload.is_update_request ? '1' : '0');
  }
  if (payload.is_update_approve !== undefined) {
    formData.append('is_update_approve', payload.is_update_approve ? '1' : '0');
  }
  if (payload.has_liability !== undefined) {
    formData.append('has_liability', payload.has_liability ? 'true' : 'false');
  }
  if (payload.has_liability && payload.due_date) {
    formData.append('due_date', payload.due_date);
  }
  if (payload.has_liability && payload.liability_category && payload.flow_type !== 'liability_payment') {
    formData.append('liability_category', payload.liability_category);
  }
  if (payload.flow_type) {
    formData.append('flow_type', payload.flow_type);
  }
  if (payload.cash_liability_id !== undefined && payload.cash_liability_id !== null && payload.cash_liability_id > 0) {
    formData.append('cash_liability_id', String(payload.cash_liability_id));
  }

  if (payload.cash_flow_cashes && payload.cash_flow_cashes.length > 0) {
    payload.cash_flow_cashes.forEach((item, index) => {
      if (item.id) {
        formData.append(`cash_flow_cashes[${index}][id]`, String(item.id));
      }
      formData.append(`cash_flow_cashes[${index}][cash_id]`, String(item.cash_id));
      formData.append(`cash_flow_cashes[${index}][amount]`, String(item.amount));
      const amountOriginal =
        item.amount_original !== undefined && item.amount_original !== null
          ? item.amount_original
          : item.amount;
      formData.append(`cash_flow_cashes[${index}][amount_original]`, String(amountOriginal));
      if (item.conversion_amount !== undefined && item.conversion_amount !== null) {
        formData.append(`cash_flow_cashes[${index}][conversion_amount]`, String(item.conversion_amount));
      }
      formData.append(`cash_flow_cashes[${index}][type]`, item.type);
    });
  }

  return formData;
};

export async function fetchCashFlow(params: CashFlowFilterParams = {}): Promise<CashFlowListResult> {
  const response = await apiClient.get<CashFlowListResponse>(BASE_PATH, {
    params: {
      page: params.page ?? 1,
      per_page: params.per_page ?? 10,
      company_id: params.company_id || undefined,
      search: params.search || undefined,
      code: params.code || params.search || undefined,
      start_date: params.start_date || undefined,
      end_date: params.end_date || undefined,
      is_posted: params.is_posted !== undefined ? params.is_posted : undefined,
      is_paid: params.is_paid !== undefined ? params.is_paid : undefined,
      transaction_of: params.transaction_of || undefined,
      transaction_type: params.transaction_type || undefined,
    },
  });

  const payload = ensureSuccess(toSuccessPayload(response.data));

  return {
    data: (payload.data ?? []).map((item) => normalizeCashFlow(item)),
    meta: mapLaravelPaginationMeta(payload),
    hasNextPage: Boolean(payload.next_page_url),
  };
}

export async function fetchCashFlowDetail(id: number | string) {
  const response = await apiClient.get<CashFlowItemResponse>(`${BASE_PATH}/${id}`);
  const payload = ensureSuccess(toSuccessPayload(response.data));
  return normalizeCashFlow(payload);
}

export async function createCashFlow(payload: CashFlowPayload) {
  const response = await apiClient.post<CashFlowItemResponse>(BASE_PATH, buildCashFlowFormData(payload));
  const item = ensureSuccess(toSuccessPayload(response.data));
  return normalizeCashFlow(item);
}

export async function updateCashFlow(id: number | string, payload: CashFlowPayload) {
  const formData = buildCashFlowFormData(payload);
  formData.append('_method', 'PUT');
  const response = await apiClient.post<CashFlowItemResponse>(`${BASE_PATH}/${id}`, formData);
  const item = ensureSuccess(toSuccessPayload(response.data));
  return normalizeCashFlow(item);
}

export async function deleteCashFlow(id: number | string) {
  await apiClient.delete(`${BASE_PATH}/${id}`);
}

export async function toggleCashFlowPaymentStatus(id: number | string, isPaid: boolean) {
  const response = await apiClient.put<CashFlowItemResponse>(`${BASE_PATH}/${id}/paid-status`, {
    is_paid: isPaid ? 'true' : 'false',
  });
  const item = ensureSuccess(toSuccessPayload(response.data));
  return normalizeCashFlow(item);
}

export async function toggleCashFlowPostedStatus(id: number | string, isPosted: boolean) {
  const response = await apiClient.put<CashFlowItemResponse>(`${BASE_PATH}/${id}/posted-status`, {
    is_posted: isPosted,
  });
  const item = ensureSuccess(toSuccessPayload(response.data));
  return normalizeCashFlow(item);
}

export async function syncCashFlowPpnData(id: number | string) {
  await apiClient.post(`${BASE_PATH}/sync-ppn-data`, {
    cash_flow_id: id,
  });
}

export async function syncCashFlowToTransactionFlow(
  id: number | string,
  body?: { is_update_approve?: boolean },
): Promise<KasHarian> {
  const response = await apiClient.put<CashFlowItemResponse>(
    `${BASE_PATH}/${id}/transaction-flow-sync`,
    body ?? {},
  );
  const item = ensureSuccess(toSuccessPayload(response.data));
  return normalizeCashFlow(item);
}

export async function approveCashFlowUpdate(
  id: number | string,
  isUpdateApprove: boolean = true,
): Promise<KasHarian> {
  const response = await apiClient.put<CashFlowItemResponse>(
    `${BASE_PATH}/${id}/update-approve-status`,
    { is_update_approve: isUpdateApprove },
  );
  const item = ensureSuccess(toSuccessPayload(response.data));
  return normalizeCashFlow(item);
}

export async function fetchCashFlowStats(params: CashFlowFilterParams = {}): Promise<CashFlowStats> {
  const entries = Object.entries(params).filter(
    ([, value]) => value !== undefined && value !== null && value !== '' && value !== 'all',
  );
  const cleanParams = Object.fromEntries(entries);
  const response = await apiClient.get<LaravelApiResponse<CashFlowStats>>(`${BASE_PATH}/stats`, {
    params: cleanParams,
  });

  return ensureSuccess(response.data);
}

export async function exportCashFlow(params: CashFlowExportParams = {}): Promise<void> {
  const entries = Object.entries(params).filter(
    ([, value]) => value !== undefined && value !== null && value !== '' && value !== 'all',
  );
  const cleanParams = Object.fromEntries(entries);

  try {
    const response = await apiClient.get(`${BASE_PATH}/export`, {
      params: cleanParams,
      responseType: 'blob',
      headers: {
        Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    });

    await downloadFileFromResponse(response, 'wajira_cash_flow_data.xlsx');
  } catch (error: any) {
    if (error instanceof ApiResponseError) {
      throw error;
    }
    const message = await extractBlobErrorMessage(error, 'Gagal export data transaksi kas harian');
    throw new ApiResponseError(message);
  }
}
