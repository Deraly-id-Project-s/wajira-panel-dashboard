import {
  Transaction,
  TransactionFlowCash,
  TransactionFlowStats,
  TransactionSummary,
  CreateTransactionRequest,
} from '@/@types/transaction.types';
import { apiClient } from '@/lib/api/client';
import { ensureSuccess, type LaravelApiResponse, ApiResponseError } from '@/lib/api/response';

const basePath = '/wapi/transaction/transaction-flow';

type TransactionFlowApiModel = {
  id: number;
  uuid: string;
  company_id: number;
  unit_transaction_id: number | null;
  transaction_date: string;
  name: string | null;
  description: string | null;
  bank_usd_debit: string | number | null;
  bank_usd_credit: string | number | null;
  bank_idr_debit: string | number | null;
  bank_idr_credit: string | number | null;
  cash_idr_debit: string | number | null;
  cash_idr_credit: string | number | null;
  transaction_proof?: string | null;
  is_lock?: boolean | number | string | null;
  has_update_request?: boolean | number | string | null;
  cash_position?: {
    debet_idr_total?: number | string | null;
    credit_idr_total?: number | string | null;
    debet_usd_total?: number | string | null;
    credit_usd_total?: number | string | null;
  } | null;
  transaction_flow_cashes?: Array<{
    id?: number;
    transaction_flow_id?: number;
    cash_id: number;
    amount: number | string;
    amount_original?: number | string | null;
    type: string;
    cash?: {
      id: number;
      uuid?: string;
      code?: string;
      cash_name?: string;
      description?: string;
      currency_type?: string | null;
      currency_symbol?: string | null;
      type?: string;
    } | null;
  }>;
  created_at?: string;
  updated_at?: string;
  unit_transaction?: unknown;
};

type PaginatedResponse = LaravelApiResponse<{
  current_page: number;
  data: TransactionFlowApiModel[];
  per_page?: number;
  perPage?: number;
  total: number;
}>;

type ItemResponse = LaravelApiResponse<TransactionFlowApiModel>;

const mapTransaction = (item: TransactionFlowApiModel): Transaction => {
  const isLock = item.is_lock === true || item.is_lock === 1 || item.is_lock === '1' || item.is_lock === 'true';
  const hasUpdateRequest =
    item.has_update_request === true ||
    item.has_update_request === 1 ||
    item.has_update_request === '1' ||
    item.has_update_request === 'true';

  const transactionFlowCashes: TransactionFlowCash[] = Array.isArray(item.transaction_flow_cashes)
    ? item.transaction_flow_cashes.map((row) => ({
        id: row.id,
        transaction_flow_id: row.transaction_flow_id,
        cash_id: Number(row.cash_id),
        amount: Number(row.amount || 0),
        amount_original: row.amount_original !== undefined && row.amount_original !== null ? Number(row.amount_original) : null,
        type: row.type === 'credit' ? 'credit' : 'debet',
        cash: row.cash
          ? {
              id: Number(row.cash.id),
              uuid: row.cash.uuid,
              code: row.cash.code,
              cash_name: row.cash.cash_name,
              description: row.cash.description,
              currency_type: row.cash.currency_type,
              currency_symbol: row.cash.currency_symbol,
              type: row.cash.type,
            }
          : null,
      }))
    : [];

  return {
    id: String(item.id),
    uuid: item.uuid,
    companyId: String(item.company_id),
    unitTransactionId: item.unit_transaction_id,
    date: item.transaction_date,
    name: item.name ?? '',
    description: item.description ?? '',
    debitUSD: Number(item.bank_usd_debit || 0),
    creditUSD: Number(item.bank_usd_credit || 0),
    debitIDR: Number(item.bank_idr_debit || 0),
    creditIDR: Number(item.bank_idr_credit || 0),
    debitCash: Number(item.cash_idr_debit || 0),
    creditCash: Number(item.cash_idr_credit || 0),
    cash_position: item.cash_position
      ? {
          debet_idr_total: Number(item.cash_position.debet_idr_total || 0),
          credit_idr_total: Number(item.cash_position.credit_idr_total || 0),
          debet_usd_total: Number(item.cash_position.debet_usd_total || 0),
          credit_usd_total: Number(item.cash_position.credit_usd_total || 0),
        }
      : null,
    transaction_flow_cashes: transactionFlowCashes,
    transactionProof: item.transaction_proof ?? null,
    is_lock: isLock,
    isLock: isLock,
    has_update_request: hasUpdateRequest,
    hasUpdateRequest,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  };
};

export const getTransactions = async (companyId: string, page = 1, limit = 25, search = '', startDate?: string, endDate?: string) => {
  const response = await apiClient.get<PaginatedResponse>(basePath, {
    params: {
      company_id: companyId,
      page,
      per_page: limit,
      description: search || undefined,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
    },
  });

  const payload = ensureSuccess(response.data);
  const list = payload.data ?? [];

  return {
    data: list.map(mapTransaction),
    total: Number(payload.total ?? list.length),
    page: Number(payload.current_page ?? page),
    limit: Number(payload.per_page ?? payload.perPage ?? limit),
  };
};

export const getTransactionById = async (id: string): Promise<Transaction> => {
  const response = await apiClient.get<ItemResponse>(`${basePath}/${id}`);
  const data = ensureSuccess(response.data);
  return mapTransaction(data);
};

const buildPayload = (payload: Partial<CreateTransactionRequest>, isUpdate = false) => {
  const isFile = typeof window !== 'undefined' && payload.transactionProof instanceof File;

  if (isFile) {
    const formData = new FormData();
    if (isUpdate) {
      formData.append('_method', 'PUT');
    }
    if (payload.companyId !== undefined) formData.append('company_id', String(payload.companyId));
    if (payload.unitTransactionId) formData.append('unit_transaction_id', String(payload.unitTransactionId));
    if (payload.date !== undefined) formData.append('transaction_date', payload.date);
    if (payload.name !== undefined) formData.append('name', payload.name);
    if (payload.description !== undefined) formData.append('description', payload.description ?? '');
    if (payload.debitUSD !== undefined) formData.append('bank_usd_debit', String(payload.debitUSD ?? 0));
    if (payload.creditUSD !== undefined) formData.append('bank_usd_credit', String(payload.creditUSD ?? 0));
    if (payload.debitIDR !== undefined) formData.append('bank_idr_debit', String(payload.debitIDR ?? 0));
    if (payload.creditIDR !== undefined) formData.append('bank_idr_credit', String(payload.creditIDR ?? 0));
    if (payload.debitCash !== undefined) formData.append('cash_idr_debit', String(payload.debitCash ?? 0));
    if (payload.creditCash !== undefined) formData.append('cash_idr_credit', String(payload.creditCash ?? 0));
    if (payload.transaction_flow_cashes && payload.transaction_flow_cashes.length > 0) {
      payload.transaction_flow_cashes.forEach((item, index) => {
        formData.append(`transaction_flow_cashes[${index}][cash_id]`, String(item.cash_id));
        formData.append(`transaction_flow_cashes[${index}][amount]`, String(item.amount));
        formData.append(
          `transaction_flow_cashes[${index}][amount_original]`,
          String(item.amount_original ?? item.amount),
        );
        formData.append(`transaction_flow_cashes[${index}][type]`, item.type);
      });
    }
    if (payload.transactionProof instanceof File) {
      formData.append('transaction_proof', payload.transactionProof);
    }
    return formData;
  }

  const body: Record<string, any> = {};
  if (payload.companyId !== undefined) body.company_id = Number(payload.companyId);
  if (payload.unitTransactionId !== undefined) body.unit_transaction_id = payload.unitTransactionId ? Number(payload.unitTransactionId) : null;
  if (payload.date !== undefined) body.transaction_date = payload.date;
  if (payload.name !== undefined) body.name = payload.name;
  if (payload.description !== undefined) body.description = payload.description;
  if (payload.debitUSD !== undefined) body.bank_usd_debit = payload.debitUSD ?? 0;
  if (payload.creditUSD !== undefined) body.bank_usd_credit = payload.creditUSD ?? 0;
  if (payload.debitIDR !== undefined) body.bank_idr_debit = payload.debitIDR ?? 0;
  if (payload.creditIDR !== undefined) body.bank_idr_credit = payload.creditIDR ?? 0;
  if (payload.debitCash !== undefined) body.cash_idr_debit = payload.debitCash ?? 0;
  if (payload.creditCash !== undefined) body.cash_idr_credit = payload.creditCash ?? 0;
  if (payload.transaction_flow_cashes && payload.transaction_flow_cashes.length > 0) {
    body.transaction_flow_cashes = payload.transaction_flow_cashes.map((item) => ({
      cash_id: item.cash_id,
      amount: item.amount,
      amount_original: item.amount_original ?? item.amount,
      type: item.type,
    }));
  }
  if (typeof payload.transactionProof === 'string') body.transaction_proof = payload.transactionProof;
  return body;
};

export const createTransaction = async (payload: CreateTransactionRequest): Promise<Transaction> => {
  const data = buildPayload(payload, false);
  const response = await apiClient.post<ItemResponse>(basePath, data);
  const result = ensureSuccess(response.data);
  return mapTransaction(result);
};

export const updateTransaction = async (id: string, payload: Partial<CreateTransactionRequest>): Promise<Transaction> => {
  const data = buildPayload(payload, true);
  const isFormData = typeof window !== 'undefined' && data instanceof FormData;
  const response = isFormData
    ? await apiClient.post<ItemResponse>(`${basePath}/${id}`, data)
    : await apiClient.put<ItemResponse>(`${basePath}/${id}`, data);
  const result = ensureSuccess(response.data);
  return mapTransaction(result);
};

export const deleteTransaction = async (id: string): Promise<void> => {
  const response = await apiClient.delete<LaravelApiResponse<null>>(`${basePath}/${id}`);
  const payload = response.data;
  if (payload.status === false) {
    throw new ApiResponseError(payload.message ?? 'Failed to delete transaction');
  }
};

export const exportTransactions = async (
  companyId: string,
  search = '',
  startDate?: string,
  endDate?: string,
): Promise<void> => {
  const response = await apiClient.get(`${basePath}/export`, {
    params: {
      company_id: companyId,
      description: search || undefined,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
    },
    responseType: 'blob',
  });

  const contentType = response.headers['content-type'];
  const isJson = typeof contentType === 'string' && contentType.includes('application/json');

  if (isJson) {
    const textData = await (response.data as Blob).text();
    const jsonResponse = JSON.parse(textData);
    throw new ApiResponseError(jsonResponse.message ?? 'Gagal mengekspor arus transaksi');
  }

  const url = window.URL.createObjectURL(new Blob([response.data as Blob]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `Arus_Transaksi_${Date.now()}.xlsx`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};

export const syncTransactionFlowToCashFlow = async (
  id: string | number,
  body?: { is_update_approve?: boolean },
): Promise<Record<string, any> | null> => {
  const response = await apiClient.put<LaravelApiResponse<Record<string, any>>>(
    `${basePath}/${id}/cash-flow-sync`,
    body ?? {},
  );
  return ensureSuccess(response.data);
};

export const getTransactionStats = async (
  companyId: string,
  search = '',
  startDate?: string,
  endDate?: string,
): Promise<TransactionFlowStats> => {
  const response = await apiClient.get<LaravelApiResponse<TransactionFlowStats>>(
    `${basePath}/stats`,
    {
      params: {
        company_id: companyId,
        description: search || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      },
    },
  );

  return ensureSuccess(response.data);
};

export const getTransactionSummary = async (companyId: string): Promise<TransactionSummary> => {
  // Fetch first page with a higher limit to approximate totals.
  const result = await getTransactions(companyId, 1, 500, '');
  const totals = result.data.reduce(
    (acc, curr) => {
      acc.totalBcaUsd += (curr.debitUSD || 0) - (curr.creditUSD || 0);
      acc.totalBcaIdr += (curr.debitIDR || 0) - (curr.creditIDR || 0);
      acc.totalCashIdr += (curr.debitCash || 0) - (curr.creditCash || 0);
      return acc;
    },
    { totalBcaUsd: 0, totalBcaIdr: 0, totalCashIdr: 0 } as TransactionSummary,
  );

  return totals;
};
