import { z } from 'zod';

export const documentTemplateSchema = z.object({
  name: z.string().trim().min(1, 'Nama template wajib diisi'),
  subject: z.union([z.string(), z.record(z.string())]),
  headerInformation: z.union([z.string(), z.record(z.string())]),
  footerInformation: z.union([z.string(), z.record(z.string())]),
  tableColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Warna tabel tidak valid'),
  personSignature: z.any().nullable().optional(),
  personSigner: z.string().trim().optional().nullable(),
  documentTemplate: z.any().nullable().optional(),
  signers: z.array(z.any()).optional(),
  additional_contents: z.any().optional(),
});

export type DocumentTemplateFormValues = z.infer<typeof documentTemplateSchema>;
