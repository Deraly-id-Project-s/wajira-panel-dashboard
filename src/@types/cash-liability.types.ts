import type { PaginationMeta } from '@/@types/pagination.types';

export type CashLiabilityTransactionType = 'payable' | 'receivable';
export type CashLiabilitySourceBy = 'system' | 'manual';

export interface CashLiabilityCashPosition {
  debet_idr_total: number;
  credit_idr_total: number;
  debet_usd_total: number;
  credit_usd_total: number;
}

export interface CashLiabilityCashFlowSummary {
  id: number;
  uuid?: string;
  company_id: number;
  code: string;
  transaction_type?: 'debet' | 'credit' | string;
  date: string;
  note: string;
  is_paid: boolean;
  remaining_payment: number;
  cash_position?: CashLiabilityCashPosition | null;
  last_payment_at?: string | null;
  is_ballanced?: boolean;
  is_usd_transaction: boolean;
}

export interface CashLiabilityItem {
  id: number;
  uuid?: string;
  company_id?: number | null;
  code: string;
  source_by: CashLiabilitySourceBy | string;
  liability_type: CashLiabilityTransactionType | string;
  cash_flow_id: number | null;
  last_payment_at?: string | null;
  date?: string | null;
  description?: string | null;
  amount: number;
  due_date?: string | null;
  is_paid: boolean;
  created_at?: string;
  updated_at?: string;
  transaction_type: CashLiabilityTransactionType | string;
  principal_amount: number;
  total_paid: number;
  remaining_amount: number;
  paid_percentage: number;
  cash_flow?: CashLiabilityCashFlowSummary | null;
}

export interface CreateCashLiabilityPayload {
  company_id?: number;
  cash_flow_id?: number | null;
  liability_type?: CashLiabilityTransactionType;
  code?: string | null;
  date: string;
  description?: string | null;
  amount: number;
  due_date?: string | null;
}

export interface UpdateCashLiabilityPayload {
  company_id?: number;
  code?: string | null;
  date: string;
  description?: string | null;
  amount: number;
  due_date?: string | null;
}

export interface CashLiabilityFilterParams {
  page?: number;
  per_page?: number;
  search?: string;
  company_id?: number;
  liability_type?: CashLiabilityTransactionType | string;
  transaction_type?: CashLiabilityTransactionType | string;
  source_by?: CashLiabilitySourceBy | string;
  is_paid?: boolean;
  start_date?: string;
  end_date?: string;
}

export interface CashLiabilityPaymentCashFlow {
  id: number;
  uuid?: string;
  code: string;
  date: string;
  note?: string | null;
  transaction_type?: 'debet' | 'credit' | string;
  is_paid: boolean;
  is_posted?: boolean;
  is_usd_transaction: boolean;
  amount: number;
  cash_position?: CashLiabilityCashPosition | null;
}

export interface CashLiabilityDetail extends CashLiabilityItem {
  payment_cash_flows: CashLiabilityPaymentCashFlow[];
}

export interface CashLiabilityListResult {
  data: CashLiabilityItem[];
  meta: PaginationMeta;
  hasNextPage: boolean;
}
