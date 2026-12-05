import { useEffect, useMemo } from 'react';
import { useFieldArray, useWatch, type UseFormReturn } from 'react-hook-form';
import {
  FileText,
  Plus,
  Trash2,
  Copy,
  CheckCircle2,
  CreditCard,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Company } from '@/services/company.service';
import type { GeneralJournalFormValues } from '@/scheme/general-journal.schema';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { FileInput } from '@/components/ui/file-input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { LoadingState } from '@/components/ui/loading-state';
import { MoneyInput } from '@/components/ui/money-input';
import { SearchableSelect, type SearchableSelectOption } from '@/components/ui/searchable-select';
import { Textarea } from '@/components/ui/textarea';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import RequiredMark from '@/components/ui/required-mark';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { useAccounts } from '@/hooks/useAccount';
import { cn } from '@/lib/utils';

interface Props {
  form: UseFormReturn<GeneralJournalFormValues, any, any>;
  onSubmit: (data: GeneralJournalFormValues) => void | Promise<void>;
  companies?: Company[];
  isBusy?: boolean;
  onCancel?: () => void;
  submitLabel?: string;
  existingPaymentProof?: string | null;
  wrapWithForm?: boolean;
  // Optional backward compatibility props
  kasOptions?: any[];
  isKasLoading?: boolean;
}

export default function GeneralJournalForm({
  form,
  onSubmit,
  isBusy = false,
  onCancel,
  submitLabel = 'Simpan Jurnal',
  existingPaymentProof,
  wrapWithForm = true,
}: Props) {
  const paymentProof = form.watch('payment_proof');
  const selectedCompanyId = form.watch('company_id');

  // Query akun/COA milik perusahaan yang dipilih
  const accountQuery = useAccounts({
    page: 1,
    perPage: 1000,
    search: '',
    company_id: selectedCompanyId ? Number(selectedCompanyId) : undefined,
    enabled: Boolean(selectedCompanyId),
  });
  const akunOptions = useMemo(() => accountQuery.data?.data ?? [], [accountQuery.data?.data]);

  // Field Array untuk rincian pembayaran jurnal
  const {
    fields: paymentFields,
    append: appendPayment,
    remove: removePayment,
  } = useFieldArray({
    control: form.control,
    name: 'payments',
  });

  const watchedPayments = useWatch({
    control: form.control,
    name: 'payments',
    defaultValue: form.getValues('payments') || [],
  });

  // Pastikan selalu ada default dan minimum 1 baris
  useEffect(() => {
    if (!paymentFields || paymentFields.length === 0) {
      appendPayment({
        account_id: 0,
        debit: 0,
        credit: 0,
        amount: 0,
        note: '',
      });
    }
  }, [paymentFields, appendPayment]);

  // Set ID akun yang sudah dipilih untuk mencegah pemilihan berulang
  const selectedAccountIds = useMemo(() => {
    const ids = new Set<number>();
    (watchedPayments || []).forEach((p) => {
      const id = Number(p?.account_id);
      if (id && id > 0) {
        ids.add(id);
      }
    });
    return ids;
  }, [watchedPayments]);

  // Perhitungan total debit dan kredit
  const { totalDebit, totalCredit } = useMemo(() => {
    let debit = 0;
    let credit = 0;
    (watchedPayments || []).forEach((p) => {
      debit += Number(p?.debit || 0);
      credit += Number(p?.credit || 0);
    });
    return { totalDebit: debit, totalCredit: credit };
  }, [watchedPayments]);

  // Jurnal seimbang jika kedua sisi > 0 dan selisih < 0.01
  const isBalanced = totalDebit > 0 && totalCredit > 0 && Math.abs(totalDebit - totalCredit) < 0.01;

  // Cek apakah seluruh baris pembayaran sudah terisi lengkap dan seimbang
  const isPaymentDataValid = useMemo(() => {
    if (!watchedPayments || watchedPayments.length === 0) return false;
    for (const p of watchedPayments) {
      const accId = Number(p?.account_id || 0);
      const deb = Number(p?.debit || 0);
      const cred = Number(p?.credit || 0);
      if (accId <= 0) return false;
      if (deb <= 0 && cred <= 0) return false;
      if (deb > 0 && cred > 0) return false;
    }
    return isBalanced;
  }, [watchedPayments, isBalanced]);

  // Salin baris data (copy nominal dan catatan saja)
  const handleCopyRow = (index: number) => {
    const currentRow = form.getValues(`payments.${index}`);
    const deb = Number(currentRow?.debit || 0);
    const cred = Number(currentRow?.credit || 0);

    appendPayment({
      account_id: 0,
      debit: deb,
      credit: cred,
      amount: 0,
      note: currentRow?.note || '',
    });
    toast.info('Baris pembayaran berhasil disalin. Silakan pilih akun COA untuk baris baru.');
  };

  // Hapus atau reset baris (jika baris sisa 1, kosongkan baris tersebut)
  const handleDeleteRow = (index: number) => {
    if (paymentFields.length <= 1) {
      form.setValue('payments.0', {
        account_id: 0,
        debit: 0,
        credit: 0,
        amount: 0,
        note: '',
      }, { shouldValidate: true, shouldDirty: true });
      toast.info('Baris pembayaran telah dikosongkan');
    } else {
      removePayment(index);
    }
  };

  // Validasi mendalam sebelum pengiriman form
  const validateBeforeSubmit = (values: GeneralJournalFormValues, isMarkPaidAction: boolean): boolean => {
    if (!values.note || !values.note.trim()) {
      toast.error('Keterangan jurnal wajib diisi');
      return false;
    }

    if (!values.payments || values.payments.length === 0) {
      toast.error('Minimal harus terdapat 1 baris rincian pembayaran jurnal');
      return false;
    }

    let calculatedDebit = 0;
    let calculatedCredit = 0;

    for (let i = 0; i < values.payments.length; i++) {
      const row = values.payments[i];
      const rowNum = i + 1;
      const accId = Number(row.account_id);
      const deb = Number(row.debit || 0);
      const cred = Number(row.credit || 0);

      calculatedDebit += deb;
      calculatedCredit += cred;

      if (!accId || accId <= 0) {
        toast.error(`Akun belum dipilih pada baris ke-${rowNum}`);
        return false;
      }
      if (deb <= 0 && cred <= 0) {
        toast.error(`Nominal debit atau kredit harus lebih dari 0 pada baris ke-${rowNum}`);
        return false;
      }
      if (deb > 0 && cred > 0) {
        toast.error(`Wajib memilih salah satu antara debit atau kredit pada baris ke-${rowNum}`);
        return false;
      }
    }

    if (isMarkPaidAction) {
      const balanced = calculatedDebit > 0 && calculatedCredit > 0 && Math.abs(calculatedDebit - calculatedCredit) < 0.01;
      if (!balanced) {
        toast.error('Total debit dan kredit harus seimbang dan lebih dari 0 untuk menandai jurnal sebagai lunas.');
        return false;
      }
    }

    return true;
  };

  // Handler Submit Biasa (Draft: is_paid = false)
  const handleSaveDraft = () => {
    const currentValues = form.getValues();
    if (!validateBeforeSubmit(currentValues, false)) return;
    form.setValue('is_paid', false);
    form.handleSubmit(onSubmit)();
  };

  // Handler Submit Tandai Lunas (is_paid = true)
  const handleMarkPaid = () => {
    const currentValues = form.getValues();
    if (!validateBeforeSubmit(currentValues, true)) return;
    form.setValue('is_paid', true);
    form.handleSubmit(onSubmit)();
  };

  const formContent = (
    <div className="space-y-6">
      <FormField
        control={form.control}
        name="company_id"
        render={({ field }) => (
          <input type="hidden" value={field.value} onChange={field.onChange} />
        )}
      />

      {/* Section 1: Informasi Jurnal Umum */}
      <CollapsibleBox
        title="Informasi Jurnal Umum"
        description="Tentukan tanggal transaksi, keterangan transaksi, dan lampiran dokumen pendukung."
        icon={FileText}
        defaultExpanded={true}
      >
        <div className="grid gap-5 lg:grid-cols-2 items-start">
          {/* Kolom Kiri: Tanggal & Keterangan Jurnal */}
          <div className="space-y-4">
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-sm font-semibold text-slate-700">
                    Tanggal Jurnal Umum <RequiredMark />
                  </FormLabel>
                  <FormControl>
                    <DatePicker
                      value={field.value instanceof Date ? field.value : null}
                      onChange={(date) => field.onChange(date || new Date())}
                      disabled={isBusy}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-sm font-semibold text-slate-700">
                    Keterangan Jurnal <RequiredMark />
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Contoh: Pengeluaran operasional logistik cabang..."
                      className="min-h-24 resize-none bg-white text-xs"
                      disabled={isBusy}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* Kolom Kanan: Bukti Dokumen Pendukung */}
          <FormField
            control={form.control}
            name="payment_proof"
            render={() => (
              <FormItem className="flex flex-col">
                <FormLabel className="text-sm font-semibold text-slate-700">
                  Bukti Dokumen Pendukung (Opsional)
                </FormLabel>
                <FormControl>
                  <FileInput
                    className="flex flex-col"
                    triggerClassName="min-h-52"
                    value={paymentProof}
                    onFileChange={(file) =>
                      form.setValue('payment_proof', file, {
                        shouldDirty: true,
                        shouldTouch: true,
                        shouldValidate: true,
                      })
                    }
                    accept="image/jpeg,image/png,application/pdf"
                    helperText="PNG, JPG, atau PDF maksimal 2MB"
                    disabled={isBusy}
                  />
                </FormControl>
                {existingPaymentProof && !paymentProof ? (
                  <p className="text-xs text-slate-500 mt-1">
                    Bukti dokumen tersimpan tetap digunakan jika tidak diganti.
                  </p>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </CollapsibleBox>

      {/* Section 2: Rincian Pembayaran Jurnal */}
      <CollapsibleBox
        title="Rincian Pembayaran Jurnal"
        description="Entri pembayaran debit dan kredit jurnal umum (total debit dan kredit harus seimbang untuk menandai lunas)."
        icon={CreditCard}
        defaultExpanded={true}
      >
        <div className="space-y-4">
          {/* Header Info / Status Keseimbangan */}
          <div className="flex flex-col items-stretch gap-3 pb-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs text-slate-600 font-medium">
                Total Debit: <span className="font-bold text-emerald-700">{currenciesFormat('idr', totalDebit)}</span>
                {' '}&bull; Total Kredit:{' '}
                <span className="font-bold text-rose-700">{currenciesFormat('idr', totalCredit)}</span>
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Pilih akun COA, lalu tentukan nominal pada kolom Debit atau Kredit.
              </p>
            </div>

            {/* Balancing & Settlement Status Badge */}
            <div className="flex items-center gap-2">
              {isBalanced ? (
                <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-emerald-700 font-semibold px-3 py-1 text-xs">
                  Seimbang (Balance)
                </Badge>
              ) : (
                <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700 font-semibold px-3 py-1 text-xs">
                  Belum Seimbang
                </Badge>
              )}
            </div>
          </div>

          {/* Tabel Entri Data Pembayaran */}
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <Table className="w-full text-xs">
              <TableHeader className="bg-slate-50/90 border-b border-slate-200 text-slate-700">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-12 text-center font-bold">No</TableHead>
                  <TableHead className="min-w-[260px] font-bold">
                    Akun <RequiredMark />
                  </TableHead>
                  <TableHead className="min-w-[180px] text-right font-bold">
                    Debit (Nominal)
                  </TableHead>
                  <TableHead className="min-w-[180px] text-right font-bold">
                    Kredit (Nominal)
                  </TableHead>
                  <TableHead className="min-w-[180px] font-bold">Catatan</TableHead>
                  <TableHead className="w-24 text-center font-bold sticky right-0 bg-slate-50">
                    Aksi
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {paymentFields.map((fieldItem, pIndex) => {
                  const currentDebit = Number(watchedPayments?.[pIndex]?.debit || 0);
                  const currentCredit = Number(watchedPayments?.[pIndex]?.credit || 0);
                  const isDebitFilled = currentDebit > 0;
                  const isCreditFilled = currentCredit > 0;
                  const currentAccountId = Number(watchedPayments?.[pIndex]?.account_id || 0);

                  const isDebitDisabled = isCreditFilled || isBusy;
                  const isCreditDisabled = isDebitFilled || isBusy;

                  const disabledAccountValues = Array.from(selectedAccountIds)
                    .filter((id) => id !== currentAccountId)
                    .map((id) => String(id));

                  const rowAccountOptions: SearchableSelectOption[] = akunOptions.map((a) => {
                    const rawType = (a.type || '').toLowerCase();
                    const typeLabel = rawType === 'credit' || rawType === 'kredit' ? 'Kredit' : 'Debet';
                    return {
                      value: String(a.id),
                      label: `[${typeLabel}] ${a.code} - ${a.name}`,
                    };
                  });

                  return (
                    <TableRow
                      key={fieldItem.id}
                      className="hover:bg-slate-50/70 border-b border-slate-100 transition-colors"
                    >
                      {/* 1. Nomor Baris */}
                      <TableCell className="text-center font-medium text-slate-400">
                        {pIndex + 1}
                      </TableCell>

                      {/* 2. Pemilihan Akun (SearchableSelect) */}
                      <TableCell>
                        <FormField
                          control={form.control}
                          name={`payments.${pIndex}.account_id`}
                          render={({ field }) => (
                            <SearchableSelect
                              value={field.value ? String(field.value) : ''}
                              onChange={(val) => field.onChange(Number(val))}
                              options={rowAccountOptions}
                              disabledValues={disabledAccountValues}
                              disabledLabel="(Sudah dipilih)"
                              placeholder="Pilih akun..."
                              searchPlaceholder="Cari kode atau nama akun..."
                              emptyText="Akun tidak ditemukan."
                              loading={accountQuery.isLoading}
                              disabled={isBusy}
                            />
                          )}
                        />
                      </TableCell>

                      {/* 3. Debit (Nominal) */}
                      <TableCell className="text-right align-top">
                        <FormField
                          control={form.control}
                          name={`payments.${pIndex}.debit`}
                          render={({ field }) => (
                            <MoneyInput
                              value={field.value || 0}
                              onChangeValue={(val) => {
                                field.onChange(val);
                                if (val > 0) {
                                  form.setValue(`payments.${pIndex}.credit`, 0, {
                                    shouldValidate: true,
                                    shouldDirty: true,
                                  });
                                }
                              }}
                              currency="IDR"
                              disabled={isDebitDisabled}
                              placeholder={isCreditFilled ? 'Kredit aktif' : '0'}
                              className={cn(
                                'h-9 text-xs text-right font-semibold bg-white',
                                isDebitDisabled
                                  ? 'text-slate-400 bg-slate-100 opacity-60 cursor-not-allowed'
                                  : 'text-emerald-700',
                              )}
                            />
                          )}
                        />
                      </TableCell>

                      {/* 4. Kredit (Nominal) */}
                      <TableCell className="text-right align-top">
                        <FormField
                          control={form.control}
                          name={`payments.${pIndex}.credit`}
                          render={({ field }) => (
                            <MoneyInput
                              value={field.value || 0}
                              onChangeValue={(val) => {
                                field.onChange(val);
                                if (val > 0) {
                                  form.setValue(`payments.${pIndex}.debit`, 0, {
                                    shouldValidate: true,
                                    shouldDirty: true,
                                  });
                                }
                              }}
                              currency="IDR"
                              disabled={isCreditDisabled}
                              placeholder={isDebitFilled ? 'Debit aktif' : '0'}
                              className={cn(
                                'h-9 text-xs text-right font-semibold bg-white',
                                isCreditDisabled
                                  ? 'text-slate-400 bg-slate-100 opacity-60 cursor-not-allowed'
                                  : 'text-rose-700',
                              )}
                            />
                          )}
                        />
                      </TableCell>

                      {/* 5. Catatan */}
                      <TableCell>
                        <FormField
                          control={form.control}
                          name={`payments.${pIndex}.note`}
                          render={({ field }) => (
                            <Input
                              value={field.value || ''}
                              onChange={field.onChange}
                              placeholder="Catatan..."
                              className="h-9 text-xs bg-white"
                              disabled={isBusy}
                            />
                          )}
                        />
                      </TableCell>

                      {/* 6. Aksi: Copy Icon & Hapus Icon */}
                      <TableCell className="text-center sticky right-0 bg-white">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md"
                            title="Salin baris ini (nominal dan catatan)"
                            disabled={isBusy}
                            onClick={() => handleCopyRow(pIndex)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                            title={paymentFields.length <= 1 ? 'Kosongkan baris' : 'Hapus baris'}
                            disabled={isBusy}
                            onClick={() => handleDeleteRow(pIndex)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>

              {/* Table Footer: Totals & Balance indicator */}
              <TableFooter className="bg-slate-50/90 border-t-2 border-slate-300 font-semibold text-xs">
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={2} className="py-2.5 px-4 text-right uppercase tracking-wider text-slate-700 font-bold">
                    Total Jurnal IDR
                  </TableCell>
                  <TableCell className="py-2.5 px-4 text-right font-bold text-emerald-800 tabular-nums">
                    {currenciesFormat('idr', totalDebit)}
                  </TableCell>
                  <TableCell className="py-2.5 px-4 text-right font-bold text-rose-800 tabular-nums">
                    {currenciesFormat('idr', totalCredit)}
                  </TableCell>
                  <TableCell colSpan={2} className="py-2.5 px-4 text-center">
                    <span className="text-[11px] text-slate-600 font-medium">
                      Selisih: {currenciesFormat('idr', Math.abs(totalDebit - totalCredit))}
                    </span>
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>

          {/* Action Button Tambah Jurnal di Bawah Tabel */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                appendPayment({
                  account_id: 0,
                  debit: 0,
                  credit: 0,
                  amount: 0,
                  note: '',
                });
              }}
              disabled={isBusy}
              className="w-full sm:w-auto text-slate-700 hover:text-slate-900 border-dashed border-slate-300 hover:border-slate-400 text-xs"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Tambah Jurnal
            </Button>
          </div>
        </div>
      </CollapsibleBox>

      {/* Footer Form Action Buttons */}
      <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isBusy}>
            Batal
          </Button>
        ) : null}

        {/* Tombol Simpan Jurnal (Draft: is_paid = false) */}
        <Button
          type="button"
          variant="outline"
          onClick={handleSaveDraft}
          disabled={isBusy}
          className="border-slate-300 text-slate-700 hover:bg-slate-50"
        >
          {isBusy ? (
            <LoadingState variant="inline" text="Menyimpan..." />
          ) : (
            submitLabel
          )}
        </Button>

        {/* Tombol Tandai Lunas (Posting Lunas: is_paid = true) */}
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-block">
                <Button
                  type="button"
                  onClick={handleMarkPaid}
                  disabled={isBusy || !isPaymentDataValid}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {isBusy ? (
                    <LoadingState variant="inline" text="Menandai Lunas..." iconClassName="text-white" />
                  ) : (
                    <>
                      <CheckCircle2 className="mr-1.5 h-4 w-4" />
                      Tandai Lunas
                    </>
                  )}
                </Button>
              </span>
            </TooltipTrigger>
            {!isPaymentDataValid && (
              <TooltipContent side="top" className="text-xs max-w-xs text-center">
                {!isBalanced
                  ? 'Total debit dan kredit harus seimbang (balance) dan lebih dari 0.'
                  : 'Lengkapi seluruh data akun dan nominal pada rincian pembayaran.'}
              </TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  );

  if (!wrapWithForm) {
    return formContent;
  }

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()} className="space-y-6">
        {formContent}
      </form>
    </Form>
  );
}
