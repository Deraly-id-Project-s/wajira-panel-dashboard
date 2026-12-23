import { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { Coins, Lock, Plus, Trash2 } from 'lucide-react';
import { transactionSchema, type TransactionFormValues } from '@/scheme/transaction.schema';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InputDate } from '@/components/ui/input-date';
import { FileInput } from '@/components/ui/file-input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { LoadingState } from '@/components/ui/loading-state';
import { MoneyInput } from '@/components/ui/money-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import RequiredMark from '@/components/ui/required-mark';
import { TransactionUpdateRequestIndicator } from '@/components/features/transaction/TransactionUpdateRequestIndicator';
import { useCompany } from '@/contexts/CompanyContext';
import { useKas } from '@/hooks/useKas';
import { formatMoneyInput } from '@/lib/utils/money-input';

interface Props {
  defaultValues?: Partial<TransactionFormValues>;
  onSubmit: (data: TransactionFormValues) => Promise<void>;
  onCancel: () => void;
  isBusy?: boolean;
  isLocked?: boolean;
  hasUpdateRequest?: boolean;
  submitLabel?: string;
}

const emptyValues: TransactionFormValues = {
  date: new Date().toISOString().split('T')[0],
  name: '',
  unitTransactionId: null,
  transaction_flow_cashes: [{ cash_id: 0, amount: 0, amount_original: 0, type: 'debet' }],
  debitUSD: 0,
  creditUSD: 0,
  debitIDR: 0,
  creditIDR: 0,
  debitCash: 0,
  creditCash: 0,
  description: '',
  transactionProof: null,
};

export default function TransactionForm({
  defaultValues,
  onSubmit,
  onCancel,
  isBusy = false,
  isLocked = false,
  hasUpdateRequest = false,
  submitLabel = 'Simpan',
}: Props) {
  const { companyId } = useCompany();
  const { data: kasResponse, isLoading: isKasLoading } = useKas(companyId || undefined);
  const kasList = useMemo(() => kasResponse?.data ?? [], [kasResponse?.data]);

  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: { ...emptyValues, ...defaultValues },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'transaction_flow_cashes',
  });

  const watchedCashesRaw = useWatch({
    control: form.control,
    name: 'transaction_flow_cashes',
  });
  const watchedCashes = useMemo(() => watchedCashesRaw || [], [watchedCashesRaw]);

  const watchedFirstRowType = useWatch({
    control: form.control,
    name: 'transaction_flow_cashes.0.type',
  });
  const [firstRowType, setFirstRowType] = useState<'debet' | 'credit'>(
    () => (form.getValues('transaction_flow_cashes.0.type') as 'debet' | 'credit') || 'debet',
  );

  useEffect(() => {
    const nextType = (watchedFirstRowType as 'debet' | 'credit' | undefined) ?? watchedCashes[0]?.type;
    if (nextType === 'debet' || nextType === 'credit') {
      setFirstRowType(nextType);
    }
  }, [watchedFirstRowType, watchedCashes]);

  useEffect(() => {
    const cashes = form.getValues('transaction_flow_cashes') || [];
    cashes.forEach((item, idx) => {
      if (idx > 0 && item.type !== firstRowType) {
        form.setValue(`transaction_flow_cashes.${idx}.type`, firstRowType, {
          shouldDirty: true,
          shouldValidate: true,
        });
      }
    });
  }, [firstRowType, form]);

  // Fallback mapping for legacy records without transaction_flow_cashes
  useEffect(() => {
    if (kasList.length === 0) return;
    const current = form.getValues('transaction_flow_cashes') || [];
    const hasConfiguredCash = current.some((row) => Number(row.cash_id) > 0);
    if (hasConfiguredCash || !defaultValues) return;

    const legacyPairs: Array<{ code: string; amount: number; type: 'debet' | 'credit' }> = [
      { code: 'bca_usd', amount: Number(defaultValues.debitUSD || 0), type: 'debet' },
      { code: 'bca_usd', amount: Number(defaultValues.creditUSD || 0), type: 'credit' },
      { code: 'bca_idr', amount: Number(defaultValues.debitIDR || 0), type: 'debet' },
      { code: 'bca_idr', amount: Number(defaultValues.creditIDR || 0), type: 'credit' },
      { code: 'cash_idr', amount: Number(defaultValues.debitCash || 0), type: 'debet' },
      { code: 'cash_idr', amount: Number(defaultValues.creditCash || 0), type: 'credit' },
    ];

    const resolvedRows = legacyPairs
      .filter((pair) => pair.amount > 0)
      .map((pair) => {
        const matchedKas = kasList.find((k) => String(k.code || '').toLowerCase() === pair.code);
        if (!matchedKas) return null;
        return {
          cash_id: Number(matchedKas.id),
          amount: pair.amount,
          amount_original: pair.amount,
          type: pair.type,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    if (resolvedRows.length > 0) {
      form.setValue('transaction_flow_cashes', resolvedRows);
    }
  }, [defaultValues, form, kasList]);

  const totalSummary = useMemo(() => {
    const byCurrencyMap = new Map<string, { currency: string; symbol?: string | null; total: number }>();

    watchedCashes.forEach((item) => {
      const kas = kasList.find((k) => Number(k.id) === Number(item.cash_id));
      const amount = Number(item.amount || 0);
      const currencyCode = (kas?.currency_type || 'idr').toUpperCase();
      const existing = byCurrencyMap.get(currencyCode);
      if (existing) {
        existing.total += amount;
      } else {
        byCurrencyMap.set(currencyCode, {
          currency: currencyCode,
          symbol: kas?.currency_symbol ?? null,
          total: amount,
        });
      }
    });

    return Array.from(byCurrencyMap.values());
  }, [watchedCashes, kasList]);

  const isDisabled = isBusy || isLocked;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        {isLocked && (
          <div className="flex items-center gap-3 rounded-md border border-amber-200 bg-amber-50 p-4 text-amber-800">
            <Lock className="h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm">
              <p className="font-semibold">Data Transaksi Terkunci</p>
              <p className="text-xs text-amber-700">
                Data arus transaksi ini berstatus terkunci (is_lock: true) sehingga tidak dapat diubah atau dihapus.
              </p>
            </div>
          </div>
        )}

        <section className="space-y-5">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">Informasi Transaksi</h2>
            <p className="mt-1 text-sm text-slate-500">Masukkan identitas utama transaksi operasional.</p>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Tanggal Transaksi <RequiredMark /></FormLabel>
                  <FormControl>
                    <InputDate
                      value={field.value}
                      onChange={(e) => field.onChange(e.target.value)}
                      disabled={isDisabled}
                      placeholder="Pilih tanggal transaksi"
                      className="w-full"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex flex-wrap items-center gap-1.5">
                    <span>Nama Transaksi <RequiredMark /></span>
                    {hasUpdateRequest && <TransactionUpdateRequestIndicator variant="badge" />}
                  </FormLabel>
                  <FormControl>
                    <Input placeholder="Masukkan nama transaksi" {...field} disabled={isDisabled} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </section>

        <Separator />

        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">
                Rincian Kas &amp; Nominal Transaksi
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Pilih akun kas/bank, tipe transaksi (Debit/Kredit), dan nominal sesuai kurensi masing-masing kas.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                append({
                  cash_id: 0,
                  amount: 0,
                  amount_original: 0,
                  type: firstRowType,
                });
              }}
              disabled={isDisabled || (kasList.length > 0 && watchedCashes.length >= kasList.length)}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Tambah Rincian Kas
            </Button>
          </div>

          <div className="space-y-4">
            {fields.map((fieldItem, index) => {
              const selectedCashId = form.watch(`transaction_flow_cashes.${index}.cash_id`);
              const selectedKas = kasList.find((k) => Number(k.id) === Number(selectedCashId));
              const rowCurrencyCode = (selectedKas?.currency_type || 'idr').toUpperCase();
              const rowCurrencySymbol = selectedKas?.currency_symbol ?? null;
              const isNonIdrCash = rowCurrencyCode !== 'IDR';

              return (
                <div
                  key={fieldItem.id}
                  className="rounded-md border border-slate-200 bg-slate-50/40 p-4 transition-colors hover:border-slate-300"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                    <div className="md:col-span-5">
                      <FormField
                        control={form.control}
                        name={`transaction_flow_cashes.${index}.cash_id`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-medium text-slate-700">
                              Data Kas / Bank <RequiredMark />
                            </FormLabel>
                            <Select
                              value={field.value ? String(field.value) : ''}
                              onValueChange={(val) => {
                                const nextCashId = Number(val);
                                field.onChange(nextCashId);
                                const nextKas = kasList.find((k) => Number(k.id) === nextCashId);
                                const nextIsNonIdr = (nextKas?.currency_type || 'idr').toUpperCase() !== 'IDR';
                                if (!nextIsNonIdr) {
                                  const currentAmount = Number(
                                    form.getValues(`transaction_flow_cashes.${index}.amount`) || 0,
                                  );
                                  form.setValue(`transaction_flow_cashes.${index}.amount_original`, currentAmount);
                                }
                              }}
                              disabled={isDisabled || isKasLoading}
                            >
                              <FormControl>
                                <SelectTrigger className="h-10 bg-white">
                                  <SelectValue placeholder="Pilih Kas / Bank" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {isKasLoading && <SelectItem value="loading" disabled>Memuat kas...</SelectItem>}
                                {kasList.map((kas) => {
                                  const currencyLabel = (kas.currency_type || 'idr').toUpperCase();
                                  const isSelectedElsewhere = watchedCashes.some(
                                    (item, itemIdx) =>
                                      itemIdx !== index &&
                                      Number(item.cash_id) === Number(kas.id) &&
                                      Number(kas.id) > 0,
                                  );
                                  return (
                                    <SelectItem
                                      key={kas.id}
                                      value={String(kas.id)}
                                      disabled={isSelectedElsewhere}
                                    >
                                      {kas.cash_name || kas.description || kas.code} ({currencyLabel})
                                    </SelectItem>
                                  );
                                })}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="md:col-span-3">
                      <FormField
                        control={form.control}
                        name={`transaction_flow_cashes.${index}.type`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-medium text-slate-700">
                              Tipe Transaksi <RequiredMark />
                            </FormLabel>
                            {index === 0 ? (
                              <Select
                                value={field.value}
                                onValueChange={(val: 'debet' | 'credit') => {
                                  setFirstRowType(val);
                                  field.onChange(val);
                                  const cashes = form.getValues('transaction_flow_cashes') || [];
                                  cashes.forEach((_, idx) => {
                                    if (idx > 0) {
                                      form.setValue(`transaction_flow_cashes.${idx}.type`, val, {
                                        shouldDirty: true,
                                        shouldValidate: true,
                                      });
                                    }
                                  });
                                }}
                                disabled={isDisabled}
                              >
                                <FormControl>
                                  <SelectTrigger className="h-10 bg-white">
                                    <SelectValue placeholder="Pilih Tipe" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="debet">Debit (Masuk)</SelectItem>
                                  <SelectItem value="credit">Kredit (Keluar)</SelectItem>
                                </SelectContent>
                              </Select>
                            ) : (
                              <>
                                <Select value={firstRowType} disabled>
                                  <FormControl>
                                    <SelectTrigger className="h-10 bg-slate-50 cursor-not-allowed opacity-80">
                                      <SelectValue placeholder="Pilih Tipe" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    <SelectItem value="debet">Debit (Masuk)</SelectItem>
                                    <SelectItem value="credit">Kredit (Keluar)</SelectItem>
                                  </SelectContent>
                                </Select>
                                <p className="text-[10px] text-slate-400 mt-1">Mengikuti tipe baris pertama</p>
                              </>
                            )}
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="md:col-span-3">
                      <FormField
                        control={form.control}
                        name={`transaction_flow_cashes.${index}.amount`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-medium text-slate-700">
                              Nominal ({rowCurrencyCode}) <RequiredMark />
                            </FormLabel>
                            <FormControl>
                              <MoneyInput
                                currency={rowCurrencyCode}
                                currencySymbol={rowCurrencySymbol}
                                value={field.value}
                                onChangeValue={(val) => {
                                  field.onChange(val);
                                  if (!isNonIdrCash) {
                                    form.setValue(`transaction_flow_cashes.${index}.amount_original`, val, {
                                      shouldDirty: true,
                                      shouldValidate: true,
                                    });
                                  }
                                }}
                                disabled={isDisabled}
                                placeholder="0"
                                className="h-10 bg-white"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="flex md:h-10 items-end justify-end md:col-span-1">
                      {fields.length > 1 ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => remove(index)}
                          disabled={isDisabled}
                          className="h-10 w-10 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Hapus kas ini"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {isNonIdrCash && (
                    <div className="mt-3 pt-3 border-t border-slate-200/70 grid grid-cols-1 md:grid-cols-12 gap-4">
                      <div className="md:col-span-5">
                        <FormField
                          control={form.control}
                          name={`transaction_flow_cashes.${index}.amount_original`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-medium text-slate-700">
                                Nominal Kurensi (IDR)
                              </FormLabel>
                              <FormControl>
                                <MoneyInput
                                  currency="IDR"
                                  value={field.value ?? 0}
                                  onChangeValue={(val) => field.onChange(val)}
                                  disabled={isDisabled}
                                  placeholder="0"
                                  className="h-10 bg-white"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Coins className="h-4 w-4 text-slate-500" />
                <span className="font-semibold text-slate-700">Total Nominal:</span>
                {totalSummary.filter((entry) => entry.total > 0).length > 0 ? (
                  totalSummary
                    .filter((entry) => entry.total > 0)
                    .map((entry) => (
                      <Badge
                        key={entry.currency}
                        variant="outline"
                        className={
                          entry.currency === 'IDR'
                            ? 'bg-white border-slate-200 text-slate-900 font-semibold'
                            : 'bg-blue-50 border-blue-200 text-blue-800 font-semibold'
                        }
                      >
                        {formatMoneyInput(entry.total, entry.currency, entry.symbol)}
                      </Badge>
                    ))
                ) : (
                  <span className="text-slate-400">Rp 0</span>
                )}
              </div>
              <span className="text-slate-500">
                Tipe Terpilih: <strong className="uppercase">{firstRowType === 'debet' ? 'Debit' : 'Kredit'}</strong>
              </span>
            </div>
          </div>
        </section>

        <Separator />

        <section className="space-y-5">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">Informasi Tambahan</h2>
            <p className="mt-1 text-sm text-slate-500">Tambahkan keterangan pendukung dan bukti transaksi bila ada.</p>
          </div>
          <div className="grid gap-5 md:grid-cols-2 items-stretch">
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Keterangan</FormLabel>
                  <FormControl className="flex-1 flex flex-col">
                    <Textarea
                      placeholder="Masukkan keterangan transaksi"
                      className="flex-1 min-h-32 resize-none"
                      {...field}
                      value={field.value ?? ''}
                      disabled={isDisabled}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="transactionProof"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Bukti Transaksi</FormLabel>
                  <FormControl className="flex-1 flex flex-col">
                    <FileInput
                      className="flex-1 flex flex-col"
                      triggerClassName="flex-1 min-h-32"
                      accept="image/jpeg,image/png,application/pdf"
                      value={field.value instanceof File ? field.value : null}
                      existingUrl={typeof field.value === 'string' ? field.value : null}
                      onFileChange={(file) => field.onChange(file)}
                      helperText="Format JPG, PNG, atau PDF maksimal 2MB"
                      disabled={isDisabled}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </section>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isBusy}>
            {isLocked ? 'Kembali' : 'Batal'}
          </Button>
          <Button
            type="submit"
            className="btn-primary disabled:cursor-not-allowed"
            disabled={isDisabled}
            title={isLocked ? 'Data transaksi terkunci' : undefined}
          >
            {isBusy ? (
              <LoadingState variant="inline" text="Menyimpan..." iconClassName="text-white" />
            ) : (
              <>{isLocked ? 'Terkunci' : submitLabel}</>
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
