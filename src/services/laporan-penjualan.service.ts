import { apiClient } from '@/lib/api/client';
import {
  getSparepartTransactionReport,
  getTransactionReport,
  type PaginatedTransactionReportResponse,
  type SparepartTransactionReportRow,
  type TransactionReportQuery,
  type TransactionReportRow,
} from '@/services/transaction-report.service';

export type SalesTransactionParams = Omit<TransactionReportQuery, 'type'> & { person_id?: number };
export type SalesTransactionItem = TransactionReportRow;
export type SalesSparepartTransactionItem = SparepartTransactionReportRow;
export type SalesTransactionResponse = PaginatedTransactionReportResponse<SalesTransactionItem>;
export type SalesSparepartTransactionResponse = PaginatedTransactionReportResponse<SalesSparepartTransactionItem>;

export const getLaporanPenjualan = async (
  params: SalesTransactionParams,
): Promise<SalesTransactionResponse> =>
  getTransactionReport({ ...params, type: 'sales' });

export const getLaporanPenjualanSparepart = async (
  params: SalesTransactionParams,
): Promise<SalesSparepartTransactionResponse> =>
  getSparepartTransactionReport({ ...params, type: 'sales' });

export const getCustomers = async () => {
  const response = await apiClient.get('/wapi/master-data/customer', {
    params: { per_page: 1000 },
  });
  return response.data.data;
};

export const getUnitTypes = async () => {
  const response = await apiClient.get('/wapi/master-data/unit-type', {
    params: { sort_by: 'created_at', sort_order: 'asc' },
  });
  return response.data.data;
};
