import { apiClient } from '@/lib/api/client';

export type TransactionReportType = 'purchase' | 'sales';

export interface TransactionReportQuery {
  type?: TransactionReportType;
  company_id?: string | number | null;
  unit_transaction_id?: number;
  unit_type_id?: number;
  sparepart_transaction_id?: number;
  sparepart_id?: number;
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
  purchase_price?: number | null;
  purchase_dpp?: number | null;
  purchase_ppn?: number | null;
  sales_price?: number | null;
  sales_dpp?: number | null;
  sales_ppn?: number | null;
  counterpart_transaction_id?: number | null;
  counterpart_transaction_code?: string | null;
  counterpart_transaction_date?: string | null;
  counterpart_person_name?: string | null;
  counterpart_price?: number | null;
  counterpart_dpp?: number | null;
  counterpart_ppn?: number | null;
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

export interface SimpleSearchBaseQuery {
  search?: string;
  type?: TransactionReportType;
  company_id?: string | number | null;
  person_id?: number;
  limit?: number;
}

export interface SparepartSimpleSearchQuery extends SimpleSearchBaseQuery {
  sparepart_id?: number;
}

export interface UnitTransactionOption {
  id: number;
  code: string;
  type: TransactionReportType;
  person_id: number | null;
  person_name: string | null;
  warehouse_id: number | null;
  warehouse_name: string | null;
  created_at: string;
}

export interface SparepartTransactionOption {
  id: number;
  code: string;
  nota_number: string | null;
  type: TransactionReportType;
  person_id: number | null;
  person_name: string | null;
  sparepart_id: number | null;
  sparepart_code: string | null;
  sparepart_name: string | null;
  warehouse_id: number | null;
  warehouse_name: string | null;
  transaction_date: string | null;
  created_at: string;
}

const fetchSimpleSearch = async <T>(url: string, params: Record<string, unknown>): Promise<T[]> => {
  const cleaned = Object.entries(params).reduce<Record<string, unknown>>((acc, [key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      acc[key] = value;
    }
    return acc;
  }, {});
  const response = await apiClient.get<{ data?: T[] }>(url, { params: cleaned });
  return Array.isArray(response.data?.data) ? response.data.data : [];
};

export const searchUnitTransactionOptions = (params: SimpleSearchBaseQuery = {}) =>
  fetchSimpleSearch<UnitTransactionOption>('/wapi/unit-transaction/simple-search', params as Record<string, unknown>);

export const searchSparepartTransactionOptions = (params: SparepartSimpleSearchQuery = {}) =>
  fetchSimpleSearch<SparepartTransactionOption>(
    '/wapi/sparepart-transaction/sparepart-transaction/simple-search',
    params as Record<string, unknown>,
  );
