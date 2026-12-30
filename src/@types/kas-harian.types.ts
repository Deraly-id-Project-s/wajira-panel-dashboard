import type { LaravelPagination, PaginationMeta } from '@/@types/pagination.types';
import type { FinanceBilling } from '@/@types/finance-billing.types';

export interface KasHarianCash {
  id: number;
  uuid?: string;
  code: string;
  description: string;
  type: string;
  currency_type?: string | null;
  currency_symbol?: string | null;
}

export interface KasHarianAccount {
  id: number;
  uuid?: string;
  code: string;
  name: string;
  description?: string | null;
}

export interface KasHarianCompany {
  id: number;
  uuid?: string;
  name: string;
}

export interface KasHarianCashPositionCurrency {
  currency_type: string;
  currency_symbol?: string | null;
  currency_label?: string;
  debet_total: number;
  credit_total: number;
  debet_original_total: number;
  credit_original_total: number;
  net_total: number;
}

export interface KasHarianCashPositionTotals {
  debet_idr_equivalent: number;
  credit_idr_equivalent: number;
  net_idr_equivalent: number;
}

export interface KasHarianCashPosition {
  debet_idr_total?: number;
  credit_idr_total?: number;
  debet_usd_total?: number;
  credit_usd_total?: number;
  by_currency?: Record<string, KasHarianCashPositionCurrency>;
  currencies?: KasHarianCashPositionCurrency[];
  totals?: KasHarianCashPositionTotals;
}

export interface KasHarianRemainingPaymentCurrency {
  currency_type: string;
  currency_symbol?: string | null;
  currency_label?: string;
  expected_amount: number;
  expected_original: number;
  paid_amount: number;
  paid_original: number;
  remaining_amount: number;
  dual_paid_amount: number;
  dual_remaining_amount: number;
}

export interface KasHarianRemainingPaymentTotals {
  expected_idr_equivalent: number;
  paid_idr_equivalent: number;
  remaining_idr_equivalent: number;
}

export interface KasHarianRemainingPaymentSummary {
  by_currency?: Record<string, KasHarianRemainingPaymentCurrency>;
  currencies?: KasHarianRemainingPaymentCurrency[];
  totals?: KasHarianRemainingPaymentTotals;
}

export interface KasHarianCashSummary {
  cash_id: number;
  cash?: (KasHarianCash & { currency_type?: string | null; currency_symbol?: string | null; cash_name?: string; company_id?: number }) | null;
  debet_total: number;
  credit_total: number;
  debet_usd_total: number;
  credit_usd_total: number;
}

export interface KasHarianCashFlowCash {
  id: number;
  cash_flow_id: number;
  cash_id: number;
  amount: number;
  amount_original: number;
  conversion_amount?: number | null;
  type: string;
  created_at?: string;
  updated_at?: string;
  cash?: {
    id: number;
    uuid?: string;
    company_id?: number;
    currency_type?: string | null;
    currency_symbol?: string | null;
    cash_name?: string;
    type?: string;
    code?: string;
  } | null;
}

export interface KasHarianUnitTransactionUsdCost {
  id: number;
  unit_transaction_item_id?: number;
  cost_type: string;
  amount: number;
  note?: string;
  created_at?: string;
  updated_at?: string;
}

export type CashFlowTransactionOf = 'unit_type' | 'sparepart' | 'goods' | 'cash_advance' | 'other';

export interface KasHarianUnitTypeItem {
  id?: number;
  code?: string;
  name?: string;
  unit_type?: string;
  unit_model?: string;
}

export interface KasHarianUnitTransactionItemDetail {
  unit_type?: KasHarianUnitTypeItem | null;
  unit_type_name?: string | null;
  total_qty?: number;
  dpp_per_unit?: number;
  total_dpp?: number;
}

export interface KasHarianSparepartItem {
  id?: number;
  code?: string;
  name?: string;
  unit_type?: string;
}

export interface KasHarianAdditionalInformation {
  transaction_of?: CashFlowTransactionOf | string;
  unit_type?: KasHarianUnitTypeItem | null;
  unit_type_name?: string | null;
  dpp_per_unit?: number;
  total_dpp?: number;
  items?: KasHarianUnitTransactionItemDetail[];
  sparepart?: KasHarianSparepartItem | null;
  sparepart_name?: string | null;
  total_qty?: number;
  [key: string]: unknown;
}

export interface KasHarianUnitTransaction {
  id: number;
  code?: string;
  dpp_total?: number;
  ppn_total?: number;
  expedition_total?: number;
  bbn_price_total?: number;
  other_fee_total?: number;
  has_warehouse_activity?: boolean;
  has_refund_transaction?: boolean;
  expedition_fee_total?: number;
  unit_transaction_usd_costs?: KasHarianUnitTransactionUsdCost[];
  additional_information?: KasHarianAdditionalInformation | null;
}

export interface KasHarianSparepartTransactionBilling {
  id: number;
  uuid?: string;
  sparepart_transaction_id?: number;
  grand_total?: number;
  is_paid?: boolean;
  sparepart_transaction?: {
    id: number;
    type?: string;
    sparepart_id?: number;
    qty?: number;
    sparepart?: KasHarianSparepartItem | null;
    additional_information?: KasHarianAdditionalInformation | null;
  } | null;
}

export interface KasHarianUnitTransactionBilling {
  id: number;
  uuid?: string;
  unit_transaction_id: number;
  grand_total: number;
  last_payment_at?: string;
  is_paid: boolean;
  is_valid?: boolean;
  created_at?: string;
  updated_at?: string;
  unit_transaction?: KasHarianUnitTransaction | null;
}

export interface KasHarianGoodsTransactionBilling {
  id: number;
  uuid?: string;
  goods_transaction_id: number;
  grand_total: number;
  last_payment_at?: string;
  is_paid: boolean;
  is_valid?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface UnitTransactionItemDetailSummary {
  id: number;
  unit_type_id: number;
  qty: number;
  qty_total: number;
  price: number;
  price_discount: number;
  bbn_price: number;
  expedition_fee: number;
  other_fee: number;
  total_fee: number;
  dpp_total: number;
  ppn_total: number;
  hpp_total_price: number;
  sub_total: number;
  unit_type: {
    id: number;
    code: string;
    name: string;
    unit_type: string;
    unit_model: string;
    brand?: {
      id: number;
      uuid?: string;
      name: string;
    } | null;
  } | null;
}

export interface CashFlowUnitTransactionSummary {
  id: number;
  uuid?: string;
  code: string;
  type: 'purchase' | 'sales' | string;
  is_usd_transaction: boolean;
  is_refunded?: boolean;
  person?: {
    id: number;
    uuid?: string;
    code?: string;
    name: string;
    type?: string;
  } | null;
  warehouse?: {
    id: number;
    uuid?: string;
    name: string;
  } | null;
  total_dpp: number;
  total_ppn: number;
  total_hpp: number;
  total_bbn: number;
  total_expedition_fee: number;
  total_other_fee: number;
  total_operational_fee: number;
  total_fee: number;
  total_purchase: number;
  total_discount: number;
  total_bruto: number;
  total_purchase_after_discount: number;
  total_fee_after_discount: number;
  total_netto: number;
  total_usd_cost?: number;
  unit_transaction_items: UnitTransactionItemDetailSummary[];
}

export interface KasHarianLinkedTransactionFlow {
  id: number;
  code?: string | null;
  name?: string | null;
  transaction_date?: string | null;
  bank_usd_debit: number;
  bank_usd_credit: number;
  bank_idr_debit: number;
  bank_idr_credit: number;
  cash_idr_debit: number;
  cash_idr_credit: number;
  has_update_request?: boolean;
}

export interface CashLiabilitySummary {
  id: number;
  uuid?: string;
  code: string;
  cash_flow_id: number;
  liability_category?: string | null;
  liability_category_label?: string | null;
  last_payment_at?: string | null;
  due_date?: string | null;
  is_paid: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface KasHarian {
  id: number;
  uuid?: string;
  company_id: number;
  flow_type?: 'normal' | 'liability_payment' | string;
  has_liability?: boolean;
  due_date?: string | null;
  liability_category?: string | null;
  cash_liability_id?: number | null;
  cash_liability?: CashLiabilitySummary | null;
  liability_reference?: CashLiabilitySummary | null;
  cash_id?: number | null;
  account_id?: number | null;
  unit_transaction_billing_id?: number | null;
  sparepart_transaction_billing_id?: number | null;
  goods_transaction_billing_id?: number | null;
  driver_cash_advance_billing_id?: number | null;
  do_invoice_billing_id?: number | null;
  transaction_of?: CashFlowTransactionOf | string | null;
  cash_flow_type?: 'debet' | 'credit' | string;
  code: string;
  date: string;
  note: string;
  amount?: number;
  debet: number;
  debet_usd?: number;
  debet_total?: number;
  credit_total?: number;
  debet_usd_total?: number;
  credit_usd_total?: number;
  debet_original?: number;
  debet_usd_original?: number;
  credit: number;
  credit_usd?: number;
  credit_original?: number;
  credit_usd_original?: number;
  payment_proof?: string | null;
  is_paid?: boolean | string | null;
  is_posted?: boolean | string | null;
  is_usd_transaction?: boolean | number | string | null;
  is_ballanced?: boolean | string | null;
  is_balanced?: boolean | string | null;
  is_valid?: boolean;
  is_update_request?: boolean;
  is_update_approve?: boolean;
  is_approve_update?: boolean;
  created_at?: string;
  updated_at?: string;
  last_payment_at?: string | null;
  grand_total?: number;
  grand_total_usd?: number;
  invoice_number?: string | null;
  remaining_payment?: number;
  remaining_payment_usd?: number;
  remaining_payment_summary?: KasHarianRemainingPaymentSummary | null;
  dual_remaining_payment?: number;
  dual_remaining_payment_usd?: number;
  cash_position?: KasHarianCashPosition | null;
  cash_summaries?: KasHarianCashSummary[];
  cash_flow_cashes?: KasHarianCashFlowCash[];
  cash?: KasHarianCash | null;
  account?: KasHarianAccount | null;
  company: KasHarianCompany;
  finance_billings?: FinanceBilling[];
  unit_transaction_billing?: KasHarianUnitTransactionBilling | null;
  goods_transaction_billing?: KasHarianGoodsTransactionBilling | null;
  sparepart_transaction_billing?: KasHarianSparepartTransactionBilling | null;
  additional_information?: KasHarianAdditionalInformation | null;
  transaction_flows?: KasHarianLinkedTransactionFlow[];
  unit_transaction?: CashFlowUnitTransactionSummary | null;
}

export interface CashFlowCashPayloadItem {
  id?: number;
  cash_id: number;
  amount: number;
  amount_original?: number | null;
  conversion_amount?: number | null;
  type: 'debet' | 'credit';
}

export interface CashFlowPayload {
  company_id: number;
  cash_id?: number;
  account_id?: number;
  transaction_of?: CashFlowTransactionOf | string | null;
  date: string;
  note: string;
  debet?: number;
  debet_usd?: number;
  credit?: number;
  credit_usd?: number;
  cash_flow_cashes?: CashFlowCashPayloadItem[];
  payment_proof?: File | null;
  is_paid?: boolean;
  is_posted?: boolean;
  is_usd_transaction?: boolean | number | string | null;
  is_valid?: boolean;
  is_update_request?: boolean;
  is_update_approve?: boolean;
  is_approve_update?: boolean;
  has_liability?: boolean;
  due_date?: string | null;
  liability_category?: string | null;
  flow_type?: 'normal' | 'liability_payment' | string;
  cash_liability_id?: number | null;
}

export interface CashFlowFilterParams {
  page?: number;
  per_page?: number;
  search?: string;
  code?: string;
  company_id?: number;
  start_date?: string;
  end_date?: string;
  month?: number | string;
  is_posted?: boolean;
  is_paid?: boolean;
  transaction_of?: string;
  transaction_type?: 'debet' | 'credit' | string;
}

export interface CashFlowExportParams {
  company_id?: number;
  is_paid?: boolean;
  is_posted?: boolean;
  is_valid?: boolean;
  transaction_of?: string;
  transaction_type?: 'debet' | 'credit' | string;
  search?: string;
  date?: string;
  start_date?: string;
  end_date?: string;
  month?: number | string;
  year?: number | string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc' | string;
}

export interface CashFlowListResponse {
  status: boolean;
  message?: string;
  errors: Record<string, string[]> | null;
  data: LaravelPagination<KasHarian>;
}

export interface CashFlowItemResponse {
  status: boolean;
  message?: string;
  errors: Record<string, string[]> | null;
  data: KasHarian;
}

export interface CashFlowListResult {
  data: KasHarian[];
  meta: PaginationMeta;
  hasNextPage: boolean;
}

export type KasHarianSource = 'billing' | 'manual';

export interface KasHarianListItem {
  id: number;
  source: KasHarianSource;
  date: string;
  last_payment_at?: string | null;
  code: string;
  invoiceNumber?: string | null;
  note: string;
  debet: number;
  debet_usd: number;
  credit: number;
  credit_usd: number;
  remaining_payment?: number;
  remaining_payment_usd?: number;
  remaining_payment_summary?: KasHarianRemainingPaymentSummary | null;
  dual_remaining_payment?: number;
  dual_remaining_payment_usd?: number;
  cash_position?: KasHarianCashPosition | null;
  accountName: string;
  cashName?: string;
  cashFlowId?: number;
  financeBillingId?: number;
  goodsTransactionBillingId?: number;
  unitTransactionBillingId?: number;
  isValid?: boolean;
  is_paid?: boolean;
  is_posted?: boolean;
  is_ballanced?: boolean;
  is_balanced?: boolean;
  is_update_request?: boolean;
  is_update_approve?: boolean;
  flow_type?: 'normal' | 'liability_payment' | string;
  has_liability?: boolean;
  cash_liability?: CashLiabilitySummary | null;
  transaction_flows?: KasHarianLinkedTransactionFlow[];
}

export interface CashFlowDailyTrendPoint {
  date: string;
  count: number;
  debet_total: number;
  credit_total: number;
  net_total: number;
}

export interface CashFlowStatsComparison {
  transactions_change_pct: number | null;
  debet_change_pct: number | null;
  credit_change_pct: number | null;
  period_days: number;
}

export interface CashFlowStats {
  total_transactions: number;
  paid_count: number;
  total_debet: number;
  total_credit: number;
  net_balance: number;
  daily_trend: CashFlowDailyTrendPoint[];
  comparison?: CashFlowStatsComparison;
}
