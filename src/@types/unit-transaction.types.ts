import { PaginationMeta } from '@/@types/pagination.types';
import { WarehouseActivity } from './warehouse-activity.types';


export interface UnitTransactionBillingHistoryCashPivot {
  unit_transaction_billing_history_id: string | number;
  cash_id: string | number;
  amount: number;
  original_amount: number;
  exchange_amount: number;
}

export interface UnitTransactionBillingHistoryCash {
  id: string | number;
  uuid?: string;
  company_id?: string | number;
  account_id?: string | number | null;
  code: string;
  cash_name: string;
  description?: string | null;
  amount: number;
  type: string;
  created_at?: string;
  updated_at?: string;
  pivot: UnitTransactionBillingHistoryCashPivot;
}

export interface UnitTransactionBillingHistory {
  id?: string;
  uuid?: string;
  unit_transaction_billing_id?: string;
  payment_proof?: string | null;
  bca_payment_amount?: number;
  cash_payment_amount?: number;
  bca_payment_usd_amount?: number;
  payment_at?: string;
  note?: string;
  created_at?: string;
  updated_at?: string;
  cashes?: UnitTransactionBillingHistoryCash[];
}

export interface UnitTransactionBilling {
  id?: string;
  uuid?: string;
  unit_transaction_id?: string;
  is_paid?: boolean;
  is_total_locked?: boolean;
  locked_at?: string | null;
  locked_by?: number | string | null;
  payment_at?: string | null;
  grand_total?: number;
  total_paid?: number;
  remaining_payment?: number;
  unit_transaction_billing_histories?: UnitTransactionBillingHistory[];
}

export interface UnitTransactionBillingSummary {
  grand_total?: number;
  latest_grand_total?: number;
  bruto_total?: number;
  hpp_total_price?: number;
  dpp_total_price?: number;
  ppn_total_price?: number;
  expedition_fee?: number;
  other_fee?: number;
  total_discount?: number;
  total_usd_payment?: number;
  total_cash_payment?: number;
  total_bca_payment?: number;
  total_bca_usd_payment?: number;
  total_paid?: number;
  total_paid_usd?: number;
  remaining_payment?: number;
  remaining_payment_usd?: number;
  remaining_nominal?: number;
  underpayment?: number;
  locked_remaining_payment?: number;
  latest_remaining_payment?: number;
  is_paid?: boolean;
  is_total_locked?: boolean;
  locked_at?: string | null;
  locked_by?: number | string | null;
}

export interface UnitTransaction {
  id: string;
  uuid?: string;
  code: string;
  created_at: string;
  supplier: string;
  warehouse: string;
  transaction_bruto_total: number;
  transaction_dpp_total: number;
  transaction_ppn_total: number;
  transaction_bbn_total: number;
  transaction_other_fee: number;
  expedition_fee_total: number;
  total_operational_fee: number;
  stock_state: string;
  unit_transaction_billing?: UnitTransactionBilling | null;
  isPaid: boolean;
  isRefunded: boolean | string | null;
  is_refunded?: boolean | number | string | null;
  paymentAt: string | null;
  remainingPayment: number;
  isUnitTypeDetailValid?: boolean;
  is_usd_transaction?: boolean;
  unit_transaction_price_usd_total?: number;
  transaction_price_usd_total?: number;
  unit_transaction_price_usd_total_actual?: number;
  total_usd_cost?: number;
  transaction_usd_cost_total?: number;
  usd_cost_freight_total?: number;
  usd_cost_box_packing_total?: number;
  usd_cost_admin_cost_total?: number;
  usd_cost_ckd_processing_cost_total?: number;
  usd_cost_bill_of_lading_switch_cost_total?: number;
  usd_cost_customs_clearance_cost_total?: number;
  usd_cost_other_total?: number;
  unit_transaction_usd_costs?: any[];
  unit_transaction_items?: any[];
  billing_summary?: UnitTransactionBillingSummary | null;
  unit_transaction_refunds?: any[];
  documentTemplateId?: string | null;
  document_archive_id?: number | null;
  document_archive?: any;
}

export interface UnitTransactionResponse {
  data: UnitTransaction[];
  meta: PaginationMeta;
}

export interface UnitTransactionPerson {
  id?: string;
  name: string;
}

export interface UnitTransactionWarehouse {
  id?: string;
  name: string;
}

export interface WarehouseSubBlock {
  id?: string | undefined;
  name?: string | undefined;
}

export interface UnitTransactionItemDetail {
  id: string;
  uuid?: string;
  unit_transaction_item_id: string;
  code: string;
  created_at: string | undefined;
  stock_state: string | null;
  max_capacity?: number;
  person: UnitTransactionPerson;
  price?: number;
  status?: string;
  unit_type_name: string | undefined;
  in_stock?: string | boolean | number | undefined;
  is_forecast?: string | boolean | undefined;
  color?: string;
  chassis_number?: string;
  machine_number?: string;
  unit_transaction_bruto_total: number;
  bruto_total?: number;
  transaction_bruto_total?: number;
  total_discount?: number;
  transaction_discount_total?: number;
  price_discount_total?: number;
  remaining_payment?: number;
  remaining_payment_usd?: number;
  unit_transaction_item_total_hpp: number;
  unit_transaction_item_total_dpp: number;
  unit_transaction_item_total_ppn: number;
  unit_transaction_item_bruto_total: number;
  total_dpp?: number;
  total_ppn?: number;
  total_hpp?: number;
  grand_total?: number;
  transaction_bbn_total: number;
  transaction_other_fee: number;
  warehouse_sub_block: WarehouseSubBlock;
  is_sold_unit: boolean | undefined;
  expedition_fee_total: number;
  total_operational_fee?: number;
  source_transaction_before_id?: number | string | null;
  source_transaction_before?: {
    id?: number | string;
    uuid?: string;
    code?: string | null;
    type?: string | null;
    transaction_type?: string | null;
  } | null;
  has_refund_transaction?: boolean;
  billing_summary?: UnitTransactionBillingSummary | null;
  unit_transaction_billing?: UnitTransactionBilling | null;
}

export interface UnitTransactionDetail {
  id: string;
  uuid?: string;
  code: string;
  created_at: string;
  stock_state: string;
  type?: string;
  max_capacity?: number;
  person: UnitTransactionPerson;
  warehouse: UnitTransactionWarehouse;
  price?: number;
  in_stock?: string;
  is_forecast?: string;
  status?: string;
  unit_type_name: string;
  color?: string;
  chassis_number?: string;
  machine_number?: string;
  unit_transaction_bruto_total: number;
  bruto_total?: number;
  transaction_bruto_total?: number;
  total_discount?: number;
  transaction_discount_total?: number;
  price_discount_total?: number;
  remaining_payment?: number;
  remaining_payment_usd?: number;
  unit_transaction_item_total_hpp: number;
  unit_transaction_item_total_dpp: number;
  unit_transaction_item_total_ppn: number;
  unit_transaction_item_bruto_total: number;
  total_dpp?: number;
  total_ppn?: number;
  total_hpp?: number;
  grand_total?: number;
  transaction_bbn_total: number;
  transaction_other_fee: number;
  expedition_fee_total: number;
  total_operational_fee?: number;
  has_refund_transaction?: boolean;
  is_refunded?: boolean | number | string | null;
  warehouse_activity?: WarehouseActivity | null;
  billing_summary?: UnitTransactionBillingSummary | null;
  unit_transaction_billing?: UnitTransactionBilling | null;
  unit_transaction_adjustments?: any[];
  unit_transaction_items?: any[];
  unit_transaction_refunds?: any[];
  isUnitTypeDetailValid?: boolean;
  is_usd_transaction?: boolean;
  documentTemplateId?: string | null;
  document_archive_id?: number | null;
  document_archive?: any;
  unit_transaction_price_usd_total?: number;
  transaction_price_usd_total?: number;
  unit_transaction_price_usd_total_actual?: number;
  total_usd_cost?: number;
  transaction_usd_cost_total?: number;
  usd_cost_freight_total?: number;
  usd_cost_box_packing_total?: number;
  usd_cost_admin_cost_total?: number;
  usd_cost_ckd_processing_cost_total?: number;
  usd_cost_bill_of_lading_switch_cost_total?: number;
  usd_cost_customs_clearance_cost_total?: number;
  usd_cost_other_total?: number;
  unit_transaction_usd_costs?: UsdCostItem[];
  pivot: {
    unit_transaction_item_detail_id: number;
  };
}

export interface UsdCostItem {
  id?: number;
  unit_transaction_item_id?: number | string;
  cost_type: string;
  amount: number;
  note?: string | null;
}

export interface UnitTransactionItem {
  id: string;
  uuid?: string;
  unit_transaction_id: string;
  unit_type_id?: string;
  sparepart_id?: string;
  supplier?: {
    id?: number | string;
    name?: string;
    type?: string;
  } | null;
  customer?: {
    id?: number | string;
    name?: string;
    type?: string;
  } | null;
  is_usd_transaction?: boolean;
  qty_total: number;
  price: number;
  price_discount?: number;
  discount?: number;
  price_usd_discount?: number;
  usd_discount?: number;
  bbn_price: number;
  expedition_fee: number;
  other_fee: number;
  hpp_total_price?: number;
  dpp_total_price: number;
  ppn_total_price: number;
  price_usd?: number;
  price_per_unit_usd?: number;
  price_total?: number;
  price_total_usd?: number;
  price_usd_total?: number;
  total_usd_cost?: number;
  price_usd_additional_total?: number;
  usd_cost_freight_total?: number;
  usd_cost_box_packing_total?: number;
  usd_cost_admin_cost_total?: number;
  usd_cost_ckd_processing_cost_total?: number;
  usd_cost_bill_of_lading_switch_cost_total?: number;
  usd_cost_customs_clearance_cost_total?: number;
  usd_cost_other_total?: number;
  unit_transaction_usd_costs?: UsdCostItem[];
  dpp_tax_id?: string | number;
  ppn_tax_id?: string | number;
  ppn_tax_rate?: number;
  dpp_tax_rate?: number;
  dpp_tax?: {
    id?: number,
    tax_id?: number
    tax?: {
      id?: number,
      name?: string,
      code?: string,
    }
  };
  ppn_tax?: {
    id?: number,
    tax_id?: number
    tax?: {
      id?: number,
      name?: string,
      code?: string,
    }
  };
}

export interface UnitTransactionItemFormulaResponse {
  bbn_price: number;
  expedition_fee: number;
  other_fee: number;
  hpp_per_unit_price: number;
  dpp_per_unit_price: number;
  ppn_per_unit_price: number;
  hpp_total_price: number;
  dpp_total_price: number;
  ppn_total_price: number;
  price_per_unit_usd: number;
  price_usd: number;
  total_usd_cost: number;
  price_usd_additional_total: number; // Sum of USD additional costs
  price_usd_total: number;            // Main USD price + additional USD costs
  price_total?: number;
  price_total_usd?: number;
  price_discount?: number;
  discount?: number;
  price_usd_discount?: number;
  usd_discount?: number;
}

export interface UnitTransactionItemListResponse {
  data: UnitTransactionItem[];
  meta: PaginationMeta;
}

export interface CreateUnitTransactionItemPayload {
  unit_transaction_id: string;
  unit_type_id: string;
  sparepart_id?: string;
  qty_total: number;
  price: number;
  price_discount?: number;
  discount?: number;
  price_usd_discount?: number;
  usd_discount?: number;
  bbn_price: number;
  expedition_fee: number;
  other_fee: number;
  company_id?: string | number;
  type?: string;
  price_usd?: number;
  price_per_unit_usd?: number;
  dpp_tax_id?: number | string;
  ppn_tax_id?: number | string;
  usd_costs?: Array<{
    id?: number;
    cost_type: string;
    amount: number;
    note?: string | null;
  }>;
}

export interface UpdateUnitTransactionItemPayload {
  unit_transaction_id?: string;
  unit_type_id?: string;
  sparepart_id?: string;
  qty_total?: number;
  price?: number;
  price_discount?: number;
  discount?: number;
  price_usd_discount?: number;
  usd_discount?: number;
  bbn_price?: number;
  expedition_fee?: number;
  other_fee?: number;
  price_usd?: number;
  price_per_unit_usd?: number;
  dpp_tax_id?: number | string;
  ppn_tax_id?: number | string;
  usd_costs?: Array<{
    id?: number;
    cost_type: string;
    amount: number;
    note?: string | null;
  }>;
}

export interface TaxInfo {
  id?: string | number;
  tax_id?: string | number;
  tax?: {
    id?: string | number;
    name?: string;
    code?: string;
  } | null;
}

export interface UnitTransactionItemSummary {
  id: string;
  unit_transaction_id: string;
  unit_transaction_code?: string;
  unit_type_id?: string;
  sparepart_id?: string;
  qty_total: number;
  price: number;
  price_discount?: number;
  discount?: number;
  price_usd_discount?: number;
  usd_discount?: number;
  bbn_price: number;
  expedition_fee: number;
  price_usd?: number;
  price_per_unit_usd?: number;
  other_fee: number;
  hpp_per_unit_price?: number;
  dpp_per_unit_price?: number;
  ppn_per_unit_price?: number;
  dpp_tax_id?: string | number;
  ppn_tax_id?: string | number;
  dpp_tax_rate?: number;
  ppn_tax_rate?: number;
  hpp_total_price?: number;
  dpp_total_price?: number;
  ppn_total_price?: number;
  price_total?: number;
  price_total_usd?: number;
  price_usd_total?: number;
  dpp_tax?: TaxInfo | null;
  ppn_tax?: TaxInfo | null;
  is_usd_transaction?: boolean;
  total_usd_cost?: number;
  usd_cost_freight_total?: number;
  usd_cost_box_packing_total?: number;
  usd_cost_admin_cost_total?: number;
  usd_cost_ckd_processing_cost_total?: number;
  usd_cost_bill_of_lading_switch_cost_total?: number;
  usd_cost_customs_clearance_cost_total?: number;
  usd_cost_other_total?: number;
  unit_transaction_usd_costs?: any[];
  usd_costs?: any[];
  unit_transaction?: any;
  unit_type?: {
    id?: string | number;
    name?: string;
    code?: string;
  } | null;
  unit_transaction_item_details?: UnitTransactionItemDetail[];
}

export interface TransactionAdjustment {
  id: string;
  unit_transaction_id: string;
  cash_id?: string;
  amount: number;
  description: string;
  date?: string;
  created_at?: string;
}

export interface UnitTransactionItemDetailListResponse {
  data: UnitTransactionItemDetail[];
  meta: PaginationMeta;
}

export interface UnitTransactionTypeDetail {
  id: string;
  unit_transaction_item_id: string;
  warehouse_sub_block_id?: string | null;
  uuid: string;
  color?: string | null;
  machine_number?: string | null;
  chassis_number?: string | null;
  in_stock: boolean;
  is_forecast: boolean;
  status?: string | null;
  stock_state?: string | null;
  is_sold_unit: boolean;
  created_at?: string;
  updated_at?: string;
  supplier?: {
    id: number | string;
    name: string;
    type?: string;
  } | null;
  customer?: {
    id: number | string;
    name: string;
    type?: string;
  } | null;
  person?: {
    id: number | string;
    uuid?: string;
    code?: string;
    type?: string;
    name: string;
  } | null;
  unit_transaction_item: {
    id: string;
    unit_transaction_id: string;
    unit_type_id: string;
    price?: number;
    price_usd?: number;
    price_per_unit_usd?: number;
    unit_type: {
      id: string;
      code: string;
      name: string;
      unit_type?: string | null;
      unit_model?: string | null;
      buy_price: number;
      sell_price: number;
    } | null;
  } | null;
  warehouse_sub_block: WarehouseSubBlock | null;
}

export interface UnitTransactionTypeDetailListResponse {
  data: UnitTransactionTypeDetail[];
  meta: PaginationMeta;
}

export interface CreateUnitItemDetailPayload {
  unit_transaction_item_id: string;
  color: string;
  machine_number: string;
  chassis_number: string;
}

export interface UpdateUnitItemDetailPayload {
  unit_transaction_item_id: string;
  color: string;
  machine_number: string;
  chassis_number: string;
}

export interface WarehouseStockUnit {
  id: number;
  color: string;
  machine_number: string;
  chassis_number: string;
  unit_type_id?: string;
  warehouse_id?: string;
  in_stock?: boolean;
  status?: string | undefined;
  warehouse_sub_block?: WarehouseSubBlock;
  stock_state?: string | null;
  is_reserved?: boolean;
  source_transaction_before_id?: number | string | null;
  source_transaction_before?: {
    id?: number | string;
    uuid?: string;
    code?: string | null;
    type?: string | null;
    transaction_type?: string | null;
  } | null;
  unit_transaction_item_sales?: {
    id?: number | string;
    unit_transaction_item_id?: number | string;
    unit_transaction_item_detail_id?: number | string;
    unit_transaction_item?: {
      id?: number | string;
      unit_transaction_id?: number | string;
      unit_transaction?: {
        id?: number | string;
        code?: string | null;
        type?: string | null;
      } | null;
    } | null;
  } | null;
}

export interface UnitTransactionItemSalesAssignment {
  id: string;
  unit_transaction_item_id: string;
  unit_transaction_details: number[];
  details: WarehouseStockUnit[];
}
