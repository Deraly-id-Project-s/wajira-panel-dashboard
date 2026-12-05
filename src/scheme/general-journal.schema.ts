import { z } from 'zod';

const fileField = z
  .custom<File | null | undefined>((value) => {
    if (value === null || value === undefined) return true;
    if (typeof File === 'undefined') return true;
    return value instanceof File;
  }, 'Bukti dokumen tidak valid')
  .optional();

const dateField = z.union([z.date(), z.string()]).pipe(
  z.coerce
    .date({
      required_error: 'Tanggal wajib diisi',
      invalid_type_error: 'Tanggal wajib diisi',
    })
    .refine((value) => !Number.isNaN(value.getTime()), 'Tanggal wajib diisi'),
);

export const generalJournalPaymentDirectSchema = z.object({
  id: z.number().optional(),
  account_id: z.number({ required_error: 'Akun (COA) wajib dipilih' }).min(1, 'Akun (COA) wajib dipilih'),
  debit: z.number().min(0).default(0),
  credit: z.number().min(0).default(0),
  type: z.enum(['debit', 'credit', 'debet', 'kredit']).optional(),
  amount: z.number().min(0).default(0),
  note: z.string().optional().nullable(),
});

export const generalJournalSchema = z
  .object({
    company_id: z.number({ required_error: 'Perusahaan wajib dipilih' }).min(1, 'Perusahaan wajib dipilih'),
    date: dateField,
    note: z.string().trim().min(3, 'Keterangan minimal 3 karakter'),
    payment_proof: fileField,
    is_paid: z.boolean().default(false),
    payments: z.array(generalJournalPaymentDirectSchema).min(1, 'Minimal harus terdapat 1 baris rincian pembayaran jurnal'),
  })
  .superRefine((value, ctx) => {
    if (!value.payments || value.payments.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Minimal harus terdapat 1 baris rincian pembayaran jurnal',
        path: ['payments'],
      });
      return;
    }

    (value.payments || []).forEach((p, pIndex) => {
      const accId = Number(p.account_id);
      const deb = Number(p.debit || 0);
      const cred = Number(p.credit || 0);

      if (!accId || accId <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Akun (COA) wajib dipilih',
          path: ['payments', pIndex, 'account_id'],
        });
      }

      if (deb <= 0 && cred <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Salah satu nominal (Debit atau Kredit) wajib diisi',
          path: ['payments', pIndex, 'debit'],
        });
      }

      if (deb > 0 && cred > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Wajib memilih salah satu antara Debit atau Kredit, tidak boleh keduanya',
          path: ['payments', pIndex, 'credit'],
        });
      }
    });
  });

export const generalJournalBillingPaymentSchema = z.object({
  general_journal_id: z.number({ required_error: 'General Journal ID wajib ada' }).min(1),
  account_id: z.number({ required_error: 'Akun (COA) wajib dipilih' }).min(1, 'Akun (COA) wajib dipilih'),
  type: z.enum(['debit', 'credit'], { required_error: 'Tipe pembayaran wajib dipilih' }).default('debit'),
  amount: z.number({ required_error: 'Nominal pembayaran wajib diisi' }).min(0.01, 'Nominal harus lebih dari 0'),
  note: z.string().trim().optional().nullable(),
  transaction_proof: fileField,
});

export type GeneralJournalFormValues = z.infer<typeof generalJournalSchema>;
export type GeneralJournalFormInput = z.input<typeof generalJournalSchema>;
export type GeneralJournalBillingPaymentFormValues = z.infer<typeof generalJournalBillingPaymentSchema>;
