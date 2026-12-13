import { z } from 'zod';

export const doEkspedisiEditSchema = z.object({
  do_order_list_tarif_id: z.coerce.number().min(1, 'Tarif wajib dipilih'),
  uj_nominal: z.coerce.number().min(0, 'Uang jalan wajib diisi'),
  target_start_date: z.date().nullable().optional(),
  target_end_date: z.date().nullable().optional(),
  driver_id: z.coerce.number().min(1, 'Driver wajib dipilih'),
  vehicle_id: z.coerce.number().min(1, 'Armada wajib dipilih'),
  vehicle_type: z.enum(['towing', 'cdd', 'fuso'], {
    required_error: 'Tipe kendaraan wajib dipilih',
  }),
  delivery_destination: z.string().optional().nullable(),
});

export type DoEkspedisiEditSchema = z.input<typeof doEkspedisiEditSchema>;

export const doEkspedisiDialogSchema = z.object({
  date: z.date({ required_error: 'Tanggal wajib diisi' }),
  vehicleId: z.string().min(1, 'Armada wajib dipilih'),
  driverId: z.string().min(1, 'Driver wajib dipilih'),
  driverNote: z.string().optional(),
});

export type DoEkspedisiDialogSchema = z.input<typeof doEkspedisiDialogSchema>;
