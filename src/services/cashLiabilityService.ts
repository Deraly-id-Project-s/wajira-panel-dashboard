import { apiClient } from '@/lib/api/client';
import { ensureSuccess, type LaravelApiResponse, mapLaravelPaginationMeta } from '@/lib/api/response';
import type { LaravelPagination } from '@/@types/pagination.types';
import type {
  CashLiabilityDetail,
  CashLiabilityFilterParams,
  CashLiabilityItem,
  CashLiabilityListResult,
  CashLiabilityPaymentCashFlow,
  CreateCashLiabilityPayload,
  UpdateCashLiabilityPayload,
} from '@/@types/cash-liability.types';

const BASE_PATH = '/wapi/finance/cash-liability';

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toBoolean = (value: unknown) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') {
    return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
  }
  return false;
};

export const normalizeCashLiability = (item: any): CashLiabilityItem => {
  const cashFlowId =
    item.cash_flow_id !== undefined && item.cash_flow_id !== null && Number(item.cash_flow_id) > 0
      ? toNumber(item.cash_flow_id)
      : null;

  return {
    id: toNumber(item.id),
    uuid: item.uuid ? String(item.uuid) : undefined,
    company_id:
      item.company_id !== undefined && item.company_id !== null
        ? toNumber(item.company_id)
        : item.cash_flow?.company_id
          ? toNumber(item.cash_flow.company_id)
          : null,
    user_id:
      item.user_id !== undefined && item.user_id !== null
        ? toNumber(item.user_id)
        : item.user?.id
          ? toNumber(item.user.id)
          : null,
    user: item.user
      ? {
          id: toNumber(item.user.id),
          name: item.user.name ? String(item.user.name) : null,
          email: item.user.email ? String(item.user.email) : null,
        }
      : null,
    person: item.person
      ? {
          id: toNumber(item.person.id),
          uuid: item.person.uuid ? String(item.person.uuid) : undefined,
          code: item.person.code ? String(item.person.code) : null,
          name: item.person.name ? String(item.person.name) : null,
          type: item.person.type ? String(item.person.type) : null,
          phone: item.person.phone ? String(item.person.phone) : null,
        }
      : null,
    person_name: item.person_name
      ? String(item.person_name)
      : item.person?.name
        ? String(item.person.name)
        : null,
    code: String(item.code ?? '-'),
    source_by: item.source_by ? String(item.source_by) : cashFlowId ? 'system' : 'manual',
    liability_type: String(item.liability_type ?? item.transaction_type ?? 'payable'),
    liability_category: item.liability_category ? String(item.liability_category) : 'general',
    liability_category_label: item.liability_category_label ? String(item.liability_category_label) : null,
    cash_flow_id: cashFlowId,
    last_payment_at: item.last_payment_at ?? null,
    date: item.date ?? item.cash_flow?.date ?? null,
    description: item.description ?? item.cash_flow?.note ?? null,
    amount: toNumber(item.amount ?? item.principal_amount),
    due_date: item.due_date ?? null,
    is_paid: toBoolean(item.is_paid),
    is_overdue: item.is_overdue !== undefined ? toBoolean(item.is_overdue) : undefined,
    created_at: item.created_at ?? '',
    updated_at: item.updated_at ?? '',
    transaction_type: String(item.transaction_type ?? item.liability_type ?? 'payable'),
    principal_amount: toNumber(item.principal_amount ?? item.amount),
    total_paid: toNumber(item.total_paid),
    remaining_amount: toNumber(item.remaining_amount),
    paid_percentage: toNumber(item.paid_percentage),
    cash_flow: item.cash_flow
      ? {
          id: toNumber(item.cash_flow.id),
          uuid: item.cash_flow.uuid ? String(item.cash_flow.uuid) : undefined,
          company_id: toNumber(item.cash_flow.company_id),
          code: String(item.cash_flow.code ?? '-'),
          flow_type: item.cash_flow.flow_type ? String(item.cash_flow.flow_type) : null,
          transaction_of: item.cash_flow.transaction_of ? String(item.cash_flow.transaction_of) : null,
          transaction_type: item.cash_flow.transaction_type ? String(item.cash_flow.transaction_type) : undefined,
          date: String(item.cash_flow.date ?? ''),
          note: String(item.cash_flow.note ?? '-'),
          is_paid: toBoolean(item.cash_flow.is_paid),
          is_valid: item.cash_flow.is_valid !== undefined ? toBoolean(item.cash_flow.is_valid) : undefined,
          is_posted: item.cash_flow.is_posted !== undefined ? toBoolean(item.cash_flow.is_posted) : undefined,
          remaining_payment: toNumber(item.cash_flow.remaining_payment),
          cash_position: item.cash_flow.cash_position
            ? {
                debet_idr_total: toNumber(item.cash_flow.cash_position.debet_idr_total),
                credit_idr_total: toNumber(item.cash_flow.cash_position.credit_idr_total),
                debet_usd_total: toNumber(item.cash_flow.cash_position.debet_usd_total),
                credit_usd_total: toNumber(item.cash_flow.cash_position.credit_usd_total),
              }
            : null,
          last_payment_at: item.cash_flow.last_payment_at ?? null,
          is_ballanced: item.cash_flow.is_ballanced !== undefined ? toBoolean(item.cash_flow.is_ballanced) : undefined,
          is_usd_transaction: toBoolean(item.cash_flow.is_usd_transaction),
          source_transaction: item.cash_flow.unit_transaction_billing?.unit_transaction
            ? {
                id: toNumber(item.cash_flow.unit_transaction_billing.unit_transaction.id),
                code: String(item.cash_flow.unit_transaction_billing.unit_transaction.code ?? '-'),
                type: item.cash_flow.unit_transaction_billing.unit_transaction.type
                  ? String(item.cash_flow.unit_transaction_billing.unit_transaction.type)
                  : null,
                label:
                  item.cash_flow.unit_transaction_billing.unit_transaction.type === 'sales'
                    ? 'Penjualan Unit'
                    : 'Pembelian Unit',
              }
            : item.cash_flow.sparepart_transaction_billing?.sparepart_transaction
              ? {
                  id: toNumber(item.cash_flow.sparepart_transaction_billing.sparepart_transaction.id),
                  code: String(item.cash_flow.sparepart_transaction_billing.sparepart_transaction.code ?? '-'),
                  type: item.cash_flow.sparepart_transaction_billing.sparepart_transaction.type
                    ? String(item.cash_flow.sparepart_transaction_billing.sparepart_transaction.type)
                    : null,
                  label:
                    item.cash_flow.sparepart_transaction_billing.sparepart_transaction.type === 'sales'
                      ? 'Penjualan Sparepart'
                      : 'Pembelian Sparepart',
                }
              : item.cash_flow.do_invoice_billing?.do_invoice
                ? {
                    id: toNumber(item.cash_flow.do_invoice_billing.do_invoice.id),
                    code: String(item.cash_flow.do_invoice_billing.do_invoice.code ?? '-'),
                    type: 'do_invoice',
                    label: 'DO Invoice',
                  }
                : null,
        }
      : null,
  };
};

export async function fetchCashLiabilities(
  params: CashLiabilityFilterParams = {},
): Promise<CashLiabilityListResult> {
  const response = await apiClient.get<LaravelApiResponse<LaravelPagination<CashLiabilityItem>>>(BASE_PATH, {
    params: {
      page: params.page ?? 1,
      per_page: params.per_page ?? 25,
      company_id: params.company_id || undefined,
      search: params.search || undefined,
      liability_type: params.liability_type || undefined,
      transaction_type: params.transaction_type || undefined,
      liability_category: params.liability_category || undefined,
      source_by: params.source_by || undefined,
      is_paid: params.is_paid !== undefined ? params.is_paid : undefined,
      start_date: params.start_date || undefined,
      end_date: params.end_date || undefined,
    },
  });

  const payload = ensureSuccess(response.data);

  return {
    data: (payload.data ?? []).map(normalizeCashLiability),
    meta: mapLaravelPaginationMeta(payload),
    hasNextPage: Boolean(payload.next_page_url),
  };
}

export async function fetchCashLiabilityDetail(id: number | string): Promise<CashLiabilityDetail> {
  const response = await apiClient.get<LaravelApiResponse<any>>(`${BASE_PATH}/${id}`);
  const raw = ensureSuccess(response.data);
  const base = normalizeCashLiability(raw);
  const rawPayments = Array.isArray(raw.payment_cash_flows) ? raw.payment_cash_flows : [];

  const payment_cash_flows: CashLiabilityPaymentCashFlow[] = rawPayments.map((p: any) => {
    const pos = p.cash_position
      ? {
          debet_idr_total: toNumber(p.cash_position.debet_idr_total),
          credit_idr_total: toNumber(p.cash_position.credit_idr_total),
          debet_usd_total: toNumber(p.cash_position.debet_usd_total),
          credit_usd_total: toNumber(p.cash_position.credit_usd_total),
        }
      : null;
    const isUsd = toBoolean(p.is_usd_transaction);
    const derivedAmount = pos
      ? isUsd
        ? Math.max(pos.debet_usd_total, pos.credit_usd_total)
        : Math.max(pos.debet_idr_total, pos.credit_idr_total)
      : toNumber(p.amount ?? p.remaining_payment);

    return {
      id: toNumber(p.id),
      uuid: p.uuid ? String(p.uuid) : undefined,
      code: String(p.code ?? '-'),
      date: String(p.date ?? ''),
      note: p.note ?? null,
      transaction_type: p.transaction_type ? String(p.transaction_type) : undefined,
      is_paid: toBoolean(p.is_paid),
      is_posted: p.is_posted !== undefined ? toBoolean(p.is_posted) : undefined,
      is_usd_transaction: isUsd,
      amount: derivedAmount,
      cash_position: pos,
    };
  });

  return {
    ...base,
    payment_cash_flows,
  };
}

export async function createCashLiability(payload: CreateCashLiabilityPayload): Promise<CashLiabilityItem> {
  const response = await apiClient.post<LaravelApiResponse<CashLiabilityItem>>(BASE_PATH, payload);
  return normalizeCashLiability(ensureSuccess(response.data));
}

export async function updateCashLiability(
  id: number | string,
  payload: UpdateCashLiabilityPayload,
): Promise<CashLiabilityItem> {
  const response = await apiClient.put<LaravelApiResponse<CashLiabilityItem>>(`${BASE_PATH}/${id}`, payload);
  return normalizeCashLiability(ensureSuccess(response.data));
}

export async function deleteCashLiability(id: number | string): Promise<void> {
  await apiClient.delete(`${BASE_PATH}/${id}`);
}
