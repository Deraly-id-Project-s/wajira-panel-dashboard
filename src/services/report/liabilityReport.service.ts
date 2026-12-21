import { apiClient } from '@/lib/api/client';
import { ensureSuccess, type LaravelApiResponse, mapLaravelPaginationMeta } from '@/lib/api/response';
import type { LaravelPagination } from '@/@types/pagination.types';
import type {
  CashLiabilityDetail,
  CashLiabilityItem,
  CashLiabilityListResult,
  LiabilityReportFilterParams,
  UpdateLiabilityPaidStatusPayload,
} from '@/@types/cash-liability.types';
import { normalizeCashLiability } from '@/services/cashLiabilityService';

const BASE_PATH = '/wapi/report/liability-report';

/**
 * Fetch paginated liability report rows from `/wapi/report/liability-report`.
 */
export async function fetchLiabilityReport(
  params: LiabilityReportFilterParams = {},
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
      cash_flow_id: params.cash_flow_id || undefined,
      is_paid: params.is_paid !== undefined ? params.is_paid : undefined,
      liability_status: params.liability_status || undefined,
      is_overdue: params.is_overdue !== undefined ? params.is_overdue : undefined,
      date_field: params.date_field || undefined,
      start_date: params.start_date || undefined,
      end_date: params.end_date || undefined,
      due_start_date: params.due_start_date || undefined,
      due_end_date: params.due_end_date || undefined,
      min_amount: params.min_amount !== undefined ? params.min_amount : undefined,
      max_amount: params.max_amount !== undefined ? params.max_amount : undefined,
    },
  });

  const payload = ensureSuccess(response.data);

  return {
    data: (payload.data ?? []).map(normalizeCashLiability),
    meta: mapLaravelPaginationMeta(payload),
    hasNextPage: Boolean(payload.next_page_url),
  };
}

/**
 * Fetch single liability report detail from `/wapi/report/liability-report/{id}`.
 */
export async function fetchLiabilityReportDetail(id: number | string): Promise<CashLiabilityDetail> {
  const response = await apiClient.get<LaravelApiResponse<CashLiabilityDetail>>(`${BASE_PATH}/${id}`);
  const raw = ensureSuccess(response.data);
  const base = normalizeCashLiability(raw);
  const payment_cash_flows = Array.isArray(raw.payment_cash_flows) ? raw.payment_cash_flows : [];

  return {
    ...base,
    payment_cash_flows,
  };
}

/**
 * Update paid status of a liability report entry via `/wapi/report/liability-report/{id}/paid-status`.
 */
export async function updateLiabilityReportPaidStatus(
  id: number | string,
  payload: UpdateLiabilityPaidStatusPayload,
): Promise<CashLiabilityItem> {
  const response = await apiClient.put<LaravelApiResponse<CashLiabilityItem>>(`${BASE_PATH}/${id}/paid-status`, payload);
  return normalizeCashLiability(ensureSuccess(response.data));
}
