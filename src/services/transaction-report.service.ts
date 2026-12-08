import { apiClient } from '@/lib/api/client';

export type TransactionReportType = 'purchase' | 'sales';

export interface TransactionReportQuery {
  type?: TransactionReportType;
  company_id?: string | number | null;
  person_name?: string;
  customer_name?: string;
  supplier_name?: string;
  machine_number?: string;
  chassis_number?: string;
  dpp?: number;
  min_dpp?: number;
  max_dpp?: number;
  ppn?: number;
  min_ppn?: number;
  max_ppn?: number;
  search?: string;
  date?: string;
  start_date?: string;
  end_date?: string;
  sort_by?:
    | 'id'
    | 'transaction_date'
    | 'transaction_code'
    | 'person_name'
    | 'machine_number'
    | 'chassis_number'
    | 'dpp'
    | 'ppn';
  sort_order?: 'asc' | 'desc';
  per_page?: number;
  page?: number;
}

export interface TransactionReportRow {
  id: number;
  unit_transaction_item_detail_id?: number;
  unit_transaction_item_id?: number;
  unit_transaction_id?: number;
  transaction_date: string;
  transaction_code: string;
  type?: TransactionReportType;
  person_name: string | null;
  unit_name: string | null;
  unit_code: string | null;
  color?: string | null;
  machine_number?: string | null;
  chassis_number?: string | null;
  qty: number;
  price: number;
  dpp: number;
  ppn: number;
  bbn: number;
  other_fee: number;
  expedition_fee: number;
  hpp_fee: number;
  total: number;
  is_paid: boolean;
  payment_status: string;
}

export interface SparepartTransactionReportRow {
  id: number;
  sparepart_transaction_id?: number;
  transaction_date: string;
  transaction_code: string;
  person_name: string | null;
  sparepart_name: string | null;
  sparepart_code: string | null;
  qty: number;
  price: number;
  discount: number;
  total: number;
  is_paid: boolean;
  payment_status: string;
}

export interface PaginatedTransactionReportResponse<T> {
  current_page: number;
  data: T[];
  last_page: number;
  per_page: number;
  total: number;
  from: number;
  to: number;
}

const normalizeReportResponse = <T>(responseData: any): PaginatedTransactionReportResponse<T> => {
  const payload = responseData?.data ?? responseData ?? {};
  const rows = Array.isArray(payload?.data) ? payload.data : [];

  return {
    current_page: Number(payload?.current_page ?? 1),
    last_page: Number(payload?.last_page ?? 1),
    per_page: Number(payload?.per_page ?? 10),
    total: Number(payload?.total ?? rows.length),
    from: Number(payload?.from ?? 0),
    to: Number(payload?.to ?? 0),
    data: rows,
  };
};

const cleanQueryParams = (params: TransactionReportQuery) =>
  Object.entries(params).reduce<Record<string, unknown>>((acc, [key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      acc[key] = value;
    }
    return acc;
  }, {});

export const getTransactionReport = async (
  params: TransactionReportQuery,
): Promise<PaginatedTransactionReportResponse<TransactionReportRow>> => {
  const response = await apiClient.get('/wapi/report/transaction-report', {
    params: cleanQueryParams(params),
  });

  return normalizeReportResponse<TransactionReportRow>(response.data);
};

export const getSparepartTransactionReport = async (
  params: TransactionReportQuery,
): Promise<PaginatedTransactionReportResponse<SparepartTransactionReportRow>> => {
  const response = await apiClient.get('/wapi/report/transaction-sparepart-report', {
    params: cleanQueryParams(params),
  });

  return normalizeReportResponse<SparepartTransactionReportRow>(response.data);
};
