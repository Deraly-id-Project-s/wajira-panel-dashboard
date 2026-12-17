import { apiClient } from '@/lib/api/client';
import { ensureSuccess, type LaravelApiResponse, mapLaravelPaginationMeta } from '@/lib/api/response';
import type { LaravelPagination } from '@/@types/pagination.types';
import type {
  CashLiabilityFilterParams,
  CashLiabilityItem,
  CashLiabilityListResult,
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

const normalizeCashLiability = (item: any): CashLiabilityItem => ({
  id: toNumber(item.id),
  uuid: item.uuid ? String(item.uuid) : undefined,
  code: String(item.code ?? '-'),
  cash_flow_id: toNumber(item.cash_flow_id),
  last_payment_at: item.last_payment_at ?? null,
  due_date: item.due_date ?? null,
  is_paid: toBoolean(item.is_paid),
  created_at: item.created_at ?? '',
  updated_at: item.updated_at ?? '',
  transaction_type: String(item.transaction_type ?? 'payable'),
  principal_amount: toNumber(item.principal_amount),
  total_paid: toNumber(item.total_paid),
  remaining_amount: toNumber(item.remaining_amount),
  paid_percentage: toNumber(item.paid_percentage),
  cash_flow: item.cash_flow
    ? {
        id: toNumber(item.cash_flow.id),
        uuid: item.cash_flow.uuid ? String(item.cash_flow.uuid) : undefined,
        company_id: toNumber(item.cash_flow.company_id),
        code: String(item.cash_flow.code ?? '-'),
        transaction_type: item.cash_flow.transaction_type ? String(item.cash_flow.transaction_type) : undefined,
        date: String(item.cash_flow.date ?? ''),
        note: String(item.cash_flow.note ?? '-'),
        is_paid: toBoolean(item.cash_flow.is_paid),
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
      }
    : null,
});

export async function fetchCashLiabilities(
  params: CashLiabilityFilterParams = {},
): Promise<CashLiabilityListResult> {
  const response = await apiClient.get<LaravelApiResponse<LaravelPagination<CashLiabilityItem>>>(BASE_PATH, {
    params: {
      page: params.page ?? 1,
      per_page: params.per_page ?? 25,
      company_id: params.company_id || undefined,
      search: params.search || undefined,
      transaction_type: params.transaction_type || undefined,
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
