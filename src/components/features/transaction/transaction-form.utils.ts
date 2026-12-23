import type { CreateTransactionRequest, Transaction } from '@/@types/transaction.types';
import type { TransactionFormValues } from '@/scheme/transaction.schema';

export function mapTransactionToFormValues(transaction: Transaction): Partial<TransactionFormValues> {
  const pivotRows = (transaction.transaction_flow_cashes ?? []).map((item) => ({
    cash_id: Number(item.cash_id),
    amount: Number(item.amount || 0),
    amount_original:
      item.amount_original !== undefined && item.amount_original !== null
        ? Number(item.amount_original)
        : Number(item.amount || 0),
    type: (item.type === 'credit' ? 'credit' : 'debet') as 'debet' | 'credit',
  }));

  return {
    date: transaction.date?.split('T')[0] ?? new Date().toISOString().split('T')[0],
    name: transaction.name ?? '',
    unitTransactionId: transaction.unitTransactionId ?? null,
    transaction_flow_cashes:
      pivotRows.length > 0
        ? pivotRows
        : [{ cash_id: 0, amount: 0, amount_original: 0, type: 'debet' }],
    debitUSD: transaction.debitUSD,
    creditUSD: transaction.creditUSD,
    debitIDR: transaction.debitIDR,
    creditIDR: transaction.creditIDR,
    debitCash: transaction.debitCash,
    creditCash: transaction.creditCash,
    description: transaction.description ?? '',
    transactionProof: transaction.transactionProof ?? null,
  };
}

export function buildTransactionRequestPayload(
  values: TransactionFormValues,
  companyId: string | number,
): CreateTransactionRequest {
  const cashes = (values.transaction_flow_cashes ?? [])
    .filter((item) => Number(item.cash_id) > 0)
    .map((item) => ({
      cash_id: Number(item.cash_id),
      amount: Number(item.amount || 0),
      amount_original:
        item.amount_original !== undefined && item.amount_original !== null && Number(item.amount_original) > 0
          ? Number(item.amount_original)
          : Number(item.amount || 0),
      type: item.type,
    }));

  return {
    companyId,
    unitTransactionId: values.unitTransactionId ?? null,
    date: values.date,
    name: values.name.trim(),
    description: values.description?.trim() ?? '',
    transaction_flow_cashes: cashes,
    transactionProof: values.transactionProof ?? null,
  };
}
