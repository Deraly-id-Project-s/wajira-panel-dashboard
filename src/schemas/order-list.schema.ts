import { z } from 'zod';

const orderListCargoItemSchema = z.object({
  localId: z.string(),
  id: z.number().optional(),
  loadContent: z.string().trim().min(1, 'Muatan wajib diisi'),
  qty: z.coerce.number().int('Qty harus berupa bilangan bulat').min(1, 'Qty minimal 1'),
});

const orderListItemSchema = z.object({
  localId: z.string(),
  id: z.number().optional(),
  customerId: z.string().min(1, 'Customer wajib dipilih'),
  tarifId: z.string().min(1, 'Tarif wajib dipilih'),
  vehicleType: z.enum(['towing', 'cdd', 'fuso']),
  vehicleId: z.string().min(1, 'Kendaraan wajib dipilih'),
  driverId: z.string().min(1, 'Driver wajib dipilih'),
  loadingIn: z.string().trim().min(1, 'Loading in wajib terisi'),
  loadingOut: z.string().trim().min(1, 'Loading out wajib terisi'),
  deliveryDestination: z.string().trim().min(1, 'Tujuan kirim wajib diisi'),
  cargoItems: z.array(orderListCargoItemSchema).min(1, 'Minimal satu item muatan'),
  driverFee: z.coerce.number().min(0),
  expeditionInvoice: z.coerce.number().min(0),
});

const safeNonNegativeNumber = (fallback = 0) =>
  z.preprocess((value) => {
    if (value === '' || value === null || value === undefined) return fallback;
    const num = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(num) ? num : fallback;
  }, z.number().min(0, 'Nilai tidak boleh negatif'));

export const orderListFormSchema = z.object({
  customerId: z.string().optional().default(''),
  status: z.enum(['draft', 'deliver', 'process', 'done', 'reject']),
  hasPpn: z.boolean().default(false),
  hasPph: z.boolean().default(false),
  ppnRate: safeNonNegativeNumber(1.1),
  pphRate: safeNonNegativeNumber(2),
  invoiceBill: safeNonNegativeNumber(0),
  ppn: safeNonNegativeNumber(0),
  pph: safeNonNegativeNumber(0),
  ujDriver: safeNonNegativeNumber(0),
  note: z.string().optional().default(''),
  items: z.array(orderListItemSchema).min(1, 'Minimal satu tarif harus ditambahkan'),
}).superRefine((values, context) => {
  const usedTarifs = new Map<string, number>();
  values.items.forEach((item, index) => {
    const previousIndex = usedTarifs.get(item.tarifId);
    if (previousIndex !== undefined) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['items', index, 'tarifId'],
        message: `Tarif sudah dipakai pada rute #${previousIndex + 1}`,
      });
      return;
    }
    usedTarifs.set(item.tarifId, index);
  });
});

export type OrderListFormSchema = z.input<typeof orderListFormSchema>;
