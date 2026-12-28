export interface UnitBilling {
  id: string;
  uuid?: string;
  company_id: string;
  unit_transaction_id: string;
  grand_total?: number;
  bruto_total?: number;
  total_paid?: number;
  remaining_payment?: number;
  remaining_payment_usd?: number;
  last_payment_at?: string;
  is_usd_transaction?: boolean;
  total_cash_payment?: number;
  total_bca_payment?: number;
  total_bca_cash_payment?: number;
  total_usd_payment?: number;
  usd_payment_set?: boolean;
  total_payment_count?: number;
  unit_transaction?: {
    id?: number | string;
    code?: string;
    is_usd_transaction?: boolean;
  };
  bca_payment: number;
  cash_payment: number;
  bca_payment_2: number;
  bca_payment_liability?: number;
  cash_payment_liability?: number;
  bca_payment_usd_liability?: number;
  payment_date: string;
  is_paid: boolean;
  is_total_locked?: boolean;
  locked_at?: string | null;
  locked_by?: number | string | null;
  locked_by_user?: {
    id?: number | string;
    name?: string;
  } | null;
  created_at?: string;
  updated_at?: string;
}

export interface UnitBillingHistory {
  id: string;
  uuid?: string;
  unit_transaction_billing_id: string;
  unit_transaction_id?: string;
  payment_proof?: string | null;
  bca_payment_amount: number;
  cash_payment_amount: number;
  bca_payment_usd_amount: number;
  bca_payment_usd_amount_original?: number;
  payment_methods?: string[];
  cashes?: Array<{
    id: string | number;
    code?: string;
    cash_name?: string;
    description?: string;
    amount: number;
    type?: string;
    pivot?: {
      unit_transaction_billing_history_id: string | number;
      cash_id: string | number;
      amount: number;
      original_amount: number;
      exchange_amount: number;
    };
  }>;
  payment_at: string;
  note?: string;
  created_at?: string;
  updated_at?: string;
}

export interface UpsertUnitBillingPayload {
  company_id: string;
  unit_transaction_id: string;
  bca_payment: number;
  cash_payment: number;
  bca_payment_2?: number;
  payment_date: string;
  is_paid: boolean;
}

export interface CreateUnitBillingPayloadV2 {
  company_id: string;
  unit_transaction_id: string;
  is_paid?: boolean;
}

export interface CreateUnitBillingHistoryPayload {
  unit_transaction_billing_id: string;
  bca_payment_amount: number;
  cash_payment_amount: number;
  bca_payment_usd_amount: number;
  payment_at: string;
  note?: string;
  cash_id?: number | string;
  payment_proof?: any;
}
