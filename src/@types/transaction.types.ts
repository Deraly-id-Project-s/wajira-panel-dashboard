export interface TransactionFlowCashInfo {
  id: number;
  uuid?: string;
  code?: string;
  cash_name?: string;
  description?: string;
  currency_type?: string | null;
  currency_symbol?: string | null;
  type?: 'bank' | 'cash' | string;
}

export interface TransactionFlowCash {
  id?: number;
  transaction_flow_id?: number;
  cash_id: number;
  amount: number;
  amount_original?: number | null;
  type: 'debet' | 'credit' | string;
  cash?: TransactionFlowCashInfo | null;
}

export interface TransactionFlowCashPayloadItem {
  cash_id: number;
  amount: number;
  amount_original?: number | null;
  type: 'debet' | 'credit';
}

export interface TransactionCashPosition {
  debet_idr_total: number;
  credit_idr_total: number;
  debet_usd_total: number;
  credit_usd_total: number;
}

export interface Transaction {
  id: string;
  uuid?: string;
  companyId: string;
  unitTransactionId?: number | string | null;
  date: string; // transaction_date
  name: string;
  description?: string;

  debitUSD: number;
  creditUSD: number;

  debitIDR: number;
  creditIDR: number;

  debitCash: number;
  creditCash: number;

  cash_position?: TransactionCashPosition | null;
  transaction_flow_cashes?: TransactionFlowCash[];

  transactionProof?: File | string | null;

  is_lock?: boolean;
  isLock?: boolean;
  has_update_request?: boolean;
  hasUpdateRequest?: boolean;

  createdAt?: string;
  updatedAt?: string;
}

export interface CreateTransactionRequest {
  companyId: string | number;
  unitTransactionId?: number | string | null;
  date: string;
  name: string;
  description?: string;
  debitUSD?: number;
  creditUSD?: number;
  debitIDR?: number;
  creditIDR?: number;
  debitCash?: number;
  creditCash?: number;
  transaction_flow_cashes?: TransactionFlowCashPayloadItem[];
  transactionProof?: File | string | null;
}

export interface TransactionAudit {
  id: string;
  transactionId: string;
  companyId: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  timestamp: string;
  userId: string;
  details: string;
  payload?: any;
}

export interface TransactionSummary {
  totalBcaUsd: number;
  totalBcaIdr: number;
  totalCashIdr: number;
}

export interface TransactionFlowDailyTrendPoint {
  date: string;
  count: number;
  total_value: number;
}

export interface TransactionFlowComparison {
  transactions_change_pct: number | null;
  value_change_pct: number | null;
  period_days: number;
}

export interface TransactionFlowStats {
  total_transactions: number;
  total_value: number;
  average_value: number;
  highest_value: number;
  daily_trend: TransactionFlowDailyTrendPoint[];
  comparison?: TransactionFlowComparison;
}
