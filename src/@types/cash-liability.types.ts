import type { PaginationMeta } from '@/@types/pagination.types';

export type CashLiabilityTransactionType = 'payable' | 'receivable';
export type CashLiabilitySourceBy = 'system' | 'manual';
export type CashLiabilityCategory = 'general' | 'director' | 'transaction' | 'bank' | 'lasing' | 'employee';

export interface CashLiabilityCashPosition {
  debet_idr_total: number;
  credit_idr_total: number;
  debet_usd_total: number;
  credit_usd_total: number;
}

export interface CashLiabilitySourceTransaction {
  code: string;
  label: string;
  type?: string | null;
  id?: number | null;
}

export interface CashLiabilityCashFlowSummary {
  id: number;
  uuid?: string;
  company_id: number;
  code: string;
  flow_type?: string | null;
  transaction_of?: string | null;
  transaction_type?: 'debet' | 'credit' | string;
  date: string;
  note: string;
  is_paid: boolean;
  is_valid?: boolean;
  is_posted?: boolean;
  remaining_payment: number;
  cash_position?: CashLiabilityCashPosition | null;
  last_payment_at?: string | null;
  is_ballanced?: boolean;
  is_usd_transaction: boolean;
  source_transaction?: CashLiabilitySourceTransaction | null;
}

export interface CashLiabilityUserSummary {
  id: number;
  name?: string | null;
  email?: string | null;
}

export interface CashLiabilityPersonSummary {
  id: number;
  uuid?: string;
  code?: string | null;
  name?: string | null;
  type?: string | null;
  phone?: string | null;
}

export interface CashLiabilityItem {
  id: number;
  uuid?: string;
  company_id?: number | null;
  user_id?: number | null;
  user?: CashLiabilityUserSummary | null;
  person?: CashLiabilityPersonSummary | null;
  person_name?: string | null;
  code: string;
  source_by: CashLiabilitySourceBy | string;
  liability_type: CashLiabilityTransactionType | string;
  liability_category?: CashLiabilityCategory | string | null;
  liability_category_label?: string | null;
  cash_flow_id: number | null;
  last_payment_at?: string | null;
  date?: string | null;
  description?: string | null;
  amount: number;
  due_date?: string | null;
  is_paid: boolean;
  is_overdue?: boolean;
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
  liability_category?: CashLiabilityCategory | string | null;
  code?: string | null;
  date: string;
  description?: string | null;
  amount: number;
  due_date?: string | null;
}

export interface UpdateCashLiabilityPayload {
  company_id?: number;
  liability_category?: CashLiabilityCategory | string | null;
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
  liability_category?: CashLiabilityCategory | string;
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

export type LiabilityReportStatus = 'paid' | 'unpaid' | 'overdue';
export type LiabilityReportDateField = 'date' | 'due_date' | 'last_payment_at';

export interface LiabilityReportFilterParams extends CashLiabilityFilterParams {
  cash_flow_id?: number;
  liability_status?: LiabilityReportStatus | string;
  is_overdue?: boolean;
  date_field?: LiabilityReportDateField | string;
  due_start_date?: string;
  due_end_date?: string;
  min_amount?: number;
  max_amount?: number;
}

export interface UpdateLiabilityPaidStatusPayload {
  is_paid: boolean;
}
