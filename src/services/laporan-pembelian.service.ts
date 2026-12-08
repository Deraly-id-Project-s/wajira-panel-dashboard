import { apiClient } from '@/lib/api/client';
import {
  getSparepartTransactionReport,
  getTransactionReport,
  type PaginatedTransactionReportResponse,
  type SparepartTransactionReportRow,
  type TransactionReportQuery,
  type TransactionReportRow,
} from '@/services/transaction-report.service';

export type PurchaseTransactionParams = Omit<TransactionReportQuery, 'type'> & { person_id?: number };
export type PurchaseTransactionItem = TransactionReportRow;
export type PurchaseSparepartTransactionItem = SparepartTransactionReportRow;
export type PurchaseTransactionResponse = PaginatedTransactionReportResponse<PurchaseTransactionItem>;
export type PurchaseSparepartTransactionResponse = PaginatedTransactionReportResponse<PurchaseSparepartTransactionItem>;

export const getLaporanPembelian = async (
  params: PurchaseTransactionParams,
): Promise<PurchaseTransactionResponse> =>
  getTransactionReport({ ...params, type: 'purchase' });

export const getLaporanPembelianSparepart = async (
  params: PurchaseTransactionParams,
): Promise<PurchaseSparepartTransactionResponse> =>
  getSparepartTransactionReport({ ...params, type: 'purchase' });

export const getSuppliers = async () => {
  const response = await apiClient.get('/wapi/master-data/supplier', {
    params: { per_page: 1000 },
  });
  return response.data.data;
};

export const getUnitTypes = async () => {
  const response = await apiClient.get('/wapi/master-data/unit-type', {
    params: { sort_by: 'created_at', sort_order: 'asc', per_page: 50 },
  });
  return response.data.data;
};
