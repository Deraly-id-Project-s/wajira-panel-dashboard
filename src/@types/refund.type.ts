import { PaginationMeta } from '@/@types/pagination.types';
import { UnitTransactionDetail } from './unit-transaction.types';

export interface RefundStatus {
  id: string;
  name: string;
  slug: 'waiting' | 'approve' | 'reject';
}

export interface UnitTransactionRefund {
  id: string;
  uuid?: string;
  code: string;
  unit_transaction_id: string;
  refund_date: string;
  refund_amount: number;
  note: string;
  status: 'waiting' | 'approve' | 'reject' | string;
  is_paid?: boolean;
  is_with_stock?: boolean;
  is_usd_transaction?: boolean;
  created_at: string;
  total_paid?: number;
  total_qty?: number;
  total_payable?: number;
  remaining_payment?: number;
  cash_id?: string | number;
  items?: UnitTransactionDetail[];
  payments?: UnitTransactionRefundPayment[];
  transaction?: {
    id?: string;
    uuid?: string;
    code?: string;
    type?: string;
    is_usd_transaction?: boolean;
    person?: {
      id?: string;
      name?: string;
    } | null;
  } | null;
  unit_transaction?: {
    id?: string;
    uuid?: string;
    code?: string;
    type?: string;
    is_usd_transaction?: boolean;
    person?: {
      id?: string;
      name?: string;
    } | null;
  } | null;
}

export interface UnitTransactionRefundPayment {
  id: string;
  uuid?: string;
  code?: string;
  unit_transaction_refund_id: string;
  cash_id?: string;
  amount: number;
  payment_date: string;
  created_at: string;
  note?: string;
}

export interface UnitTransactionRefundNominal {
  unit_transaction_id: number;
  code: string;
  type: 'purchase' | 'sales' | string;
  is_usd_transaction: boolean;
  bruto_total: number;
  discount_total: number;
  unit_transaction_total: number;
  refund_total: number;
  total_after_refund: number;
}

export interface UnitTransactionRefundListResponse {
  data: UnitTransactionRefund[];
  meta: PaginationMeta;
}

export interface CreateRefundPayload {
  company_id?: string | number;
  unit_transaction_id: string;
  refund_date: string;
  refund_amount: number;
  note?: string;
  unit_transaction_item_detail_ids: Array<string | number>;
  cash_id?: string | number;
}

export interface UpdateRefundPayload {
  company_id?: string | number;
  unit_transaction_id?: string;
  refund_date?: string;
  refund_amount?: number;
  note?: string;
  unit_transaction_item_detail_ids?: Array<string | number>;
  cash_id?: string | number;
}

export interface CreateRefundPaymentPayload {
  unit_transaction_refund_id: string;
  amount: number;
  payment_date: string;
  note?: string;
  cash_id?: string | number;
}

export interface UpdateRefundPaymentPayload {
  unit_transaction_refund_id?: string;
  amount?: number;
  payment_date?: string;
  note?: string;
  cash_id?: string | number;
}

export interface UpdateRefundPaidStatusPayload {
  is_paid: boolean;
  note?: string;
}
