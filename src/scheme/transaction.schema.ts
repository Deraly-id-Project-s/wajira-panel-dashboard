import { z } from 'zod';

const amountField = z.coerce.number().min(0, 'Nominal tidak boleh negatif').optional();

export const transactionFlowCashItemSchema = z.object({
  cash_id: z.coerce.number().min(1, 'Kas wajib dipilih'),
  amount: z.coerce.number().min(0, 'Nominal tidak boleh negatif'),
  amount_original: z.coerce.number().min(0, 'Nominal kurensi tidak boleh negatif').nullable().optional(),
  type: z.enum(['debet', 'credit']),
});

export const transactionSchema = z
  .object({
    date: z.string().min(1, 'Tanggal wajib diisi'),
    name: z.string().trim().min(1, 'Nama transaksi wajib diisi'),
    unitTransactionId: z.union([z.string(), z.number()]).nullable().optional(),
    transaction_flow_cashes: z
      .array(transactionFlowCashItemSchema)
      .min(1, 'Minimal satu rincian kas harus diisi'),
    debitUSD: amountField,
    creditUSD: amountField,
    debitIDR: amountField,
    creditIDR: amountField,
    debitCash: amountField,
    creditCash: amountField,
    description: z.string().optional(),
    transactionProof: z.union([z.custom<File>((val) => typeof window !== 'undefined' && val instanceof File), z.string()]).nullable().optional(),
  })
  .superRefine((data, ctx) => {
    const cashes = data.transaction_flow_cashes ?? [];
    const totalAmount = cashes.reduce((sum, item) => sum + Number(item.amount || 0), 0);

    if (totalAmount <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Minimal satu nominal debet atau kredit harus lebih dari 0',
        path: ['transaction_flow_cashes', 0, 'amount'],
      });
    }
  });

export type TransactionFormValues = z.infer<typeof transactionSchema>;
