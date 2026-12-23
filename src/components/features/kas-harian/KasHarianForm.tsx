import { useEffect, useMemo, useState } from 'react';
import { useFieldArray, useWatch, type UseFormReturn } from 'react-hook-form';
import { CalendarDays, Coins, FileText, Info, Plus, Trash2 } from 'lucide-react';
import type { Company } from '@/services/company.service';
import type { KasHarianFormInput, KasHarianFormValues } from '@/scheme/kas-harian.schema';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DatePicker } from '@/components/ui/date-picker';
import { FileInput } from '@/components/ui/file-input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { LoadingState } from '@/components/ui/loading-state';
import { MoneyInput } from '@/components/ui/money-input';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { useKas } from '@/hooks/useKas';
import { useCashLiabilities } from '@/hooks/useCashLiability';
import { LIABILITY_CATEGORY_OPTIONS } from '@/components/features/cash-liability/liability-category.utils';
import { Badge } from '@/components/ui/badge';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import RequiredMark from '@/components/ui/required-mark';
import { formatMoneyInput } from '@/lib/utils/money-input';

interface Props {
  form: UseFormReturn<KasHarianFormInput, unknown, KasHarianFormValues>;
  onSubmit: (data: KasHarianFormValues) => void | Promise<void>;
  companies: Company[];
  id?: string;
  isBusy?: boolean;
  onCancel?: () => void;
  submitLabel?: string;
  existingPaymentProof?: string | null;
  wrapWithForm?: boolean;
}

export default function KasHarianForm({
  form,
  onSubmit,
  companies,
  id,
  isBusy = false,
  onCancel,
  submitLabel = 'Simpan',
  existingPaymentProof,
  wrapWithForm = true,
}: Props) {
  const selectedCompanyId = form.watch('company_id');
  const paymentProof = form.watch('payment_proof');
  const hasLiability = Boolean(form.watch('has_liability'));
  const isLiabilityPayment = Boolean(form.watch('is_liability_payment'));
  const selectedCashLiabilityId = form.watch('cash_liability_id');

  const { data: kasResponse, isLoading: isKasLoading } = useKas(selectedCompanyId || undefined);
  const kasList = useMemo(() => kasResponse?.data ?? [], [kasResponse?.data]);

  const cashLiabilitiesQuery = useCashLiabilities(
    {
      company_id: selectedCompanyId || undefined,
      is_paid: false,
      per_page: 50,
    },
    {
      enabled: Boolean(selectedCompanyId) && isLiabilityPayment,
    },
  );

  const cashLiabilityList = useMemo(
    () => cashLiabilitiesQuery.data?.data ?? [],
    [cashLiabilitiesQuery.data?.data],
  );

  const cashLiabilityOptions = useMemo(
    () =>
      cashLiabilityList.map((item) => {
        const isUsd = Boolean(item.cash_flow?.is_usd_transaction);
        const currencyLabel = isUsd ? 'USD' : 'IDR';
        return {
          value: String(item.id),
          label: `${item.code}${item.cash_flow?.code ? ` (${item.cash_flow.code})` : ''}`,
          subtitle: `${item.cash_flow?.note || '-'} • Sisa: ${currenciesFormat(isUsd ? 'usd' : 'idr', item.remaining_amount)} (${currencyLabel})`,
        };
      }),
    [cashLiabilityList],
  );

  const selectedLiabilityItem = useMemo(
    () => cashLiabilityList.find((item) => Number(item.id) === Number(selectedCashLiabilityId)),
    [cashLiabilityList, selectedCashLiabilityId],
  );

  const selectedCompany = useMemo(
    () => companies.find((company) => Number(company.id) === Number(selectedCompanyId)),
    [companies, selectedCompanyId],
  );

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'cash_flow_cashes',
  });

  const cashFlowCashes = useWatch({
    control: form.control,
    name: 'cash_flow_cashes',
  });

  const watchedCashes = useMemo(() => cashFlowCashes || [], [cashFlowCashes]);

  // Data pertama dibuat acuan (reference) untuk menentukan tipe transaksi
  const watchedFirstRowType = useWatch({
    control: form.control,
    name: 'cash_flow_cashes.0.type',
  });
  const [transactionTypeState, setTransactionTypeState] = useState<'debet' | 'credit'>(
    () => (form.getValues('cash_flow_cashes.0.type') as 'debet' | 'credit') || 'debet',
  );

  useEffect(() => {
    const nextType = (watchedFirstRowType as 'debet' | 'credit' | undefined) ?? watchedCashes[0]?.type;
    if (nextType === 'debet' || nextType === 'credit') {
      setTransactionTypeState(nextType);
    }
  }, [watchedFirstRowType, watchedCashes]);

  const firstRowType = transactionTypeState;
  const activeType = firstRowType;

  // Pastikan seluruh baris rincian kas selalu sinkron mengikuti tipe transaksi data pertama
  useEffect(() => {
    const cashes = form.getValues('cash_flow_cashes') || [];
    cashes.forEach((item, idx) => {
      if (idx > 0 && item.type !== firstRowType) {
        form.setValue(`cash_flow_cashes.${idx}.type`, firstRowType, {
          shouldValidate: true,
          shouldDirty: true,
        });
      }
    });
  }, [firstRowType, form]);

  const totalSummary = useMemo(() => {
    let idrTotal = 0;
    let usdTotal = 0;
    const byCurrencyMap = new Map<string, { currency: string; symbol?: string | null; total: number }>();

    watchedCashes.forEach((item) => {
      const kas = kasList.find((k) => Number(k.id) === Number(item.cash_id));
      const amount = Number(item.amount || 0);
      const currencyCode = (kas?.currency_type || 'idr').toUpperCase();
      if (currencyCode === 'USD') {
        usdTotal += amount;
      } else if (currencyCode === 'IDR') {
        idrTotal += amount;
      }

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

    return {
      idrTotal,
      usdTotal,
      byCurrency: Array.from(byCurrencyMap.values()),
    };
  }, [watchedCashes, kasList]);

  const liabilityValidation = useMemo(() => {
    if (!isLiabilityPayment || !selectedLiabilityItem) {
      return {
        expectedCurrency: null as 'idr' | 'usd' | null,
        forcedType: null as 'debet' | 'credit' | null,
        maxNominal: null as number | null,
        currentNominal: 0,
        isExceeding: false,
        hasCurrencyMismatch: false,
      };
    }

    const hasLinkedCashFlow = Boolean(selectedLiabilityItem.cash_flow_id && selectedLiabilityItem.cash_flow);
    const expectedCurrency: 'idr' | 'usd' | null = hasLinkedCashFlow
      ? (selectedLiabilityItem.cash_flow?.is_usd_transaction ? 'usd' : 'idr')
      : null;
    const sourceType = String(
      selectedLiabilityItem.cash_flow?.transaction_type ||
      (selectedLiabilityItem.liability_type === 'payable'
        ? 'debet'
        : selectedLiabilityItem.liability_type === 'receivable'
          ? 'credit'
          : '')
    ).toLowerCase();
    const forcedType: 'debet' | 'credit' | null =
      sourceType === 'debet' ? 'credit' : sourceType === 'credit' ? 'debet' : null;
    const maxNominal = Number(selectedLiabilityItem.remaining_amount ?? 0);
    const currentNominal = expectedCurrency === 'usd' ? totalSummary.usdTotal : totalSummary.idrTotal;
    const hasCurrencyMismatch = expectedCurrency
      ? watchedCashes.some((item) => {
          if (!item.cash_id || Number(item.cash_id) <= 0) return false;
          const kas = kasList.find((k) => Number(k.id) === Number(item.cash_id));
          if (!kas) return false;
          return (kas.currency_type || 'idr').toLowerCase() !== expectedCurrency;
        })
      : false;

    return {
      expectedCurrency,
      forcedType,
      maxNominal,
      currentNominal,
      isExceeding: currentNominal > maxNominal,
      hasCurrencyMismatch,
    };
  }, [isLiabilityPayment, selectedLiabilityItem, totalSummary.idrTotal, totalSummary.usdTotal, watchedCashes, kasList]);

  useEffect(() => {
    if (!liabilityValidation.forcedType) return;
    const cashes = form.getValues('cash_flow_cashes') || [];
    cashes.forEach((item, idx) => {
      if (item.type !== liabilityValidation.forcedType) {
        form.setValue(`cash_flow_cashes.${idx}.type`, liabilityValidation.forcedType!, {
          shouldValidate: true,
          shouldDirty: true,
        });
      }
    });
  }, [liabilityValidation.forcedType, form, fields.length]);

  const handleValidatedSubmit = (values: KasHarianFormValues) => {
    if (liabilityValidation.hasCurrencyMismatch && liabilityValidation.expectedCurrency) {
      form.setError('cash_flow_cashes', {
        type: 'manual',
        message: `Kas yang dipilih harus berkurensi ${liabilityValidation.expectedCurrency.toUpperCase()}`,
      });
      return;
    }
    if (liabilityValidation.isExceeding && liabilityValidation.expectedCurrency && liabilityValidation.maxNominal !== null) {
      form.setError('cash_flow_cashes', {
        type: 'manual',
        message: `Total nominal transaksi tidak boleh melebihi sisa data hutang (${currenciesFormat(liabilityValidation.expectedCurrency, liabilityValidation.maxNominal)})`,
      });
      return;
    }
    return onSubmit(values);
  };

  const formContent = (
    <div className="space-y-6">
      <FormField control={form.control} name="company_id" render={({ field }) => <input type="hidden" value={field.value} onChange={field.onChange} />} />

      {/* Section 1: Informasi Transaksi */}
      <CollapsibleBox
        title="Informasi Transaksi"
        description="Tentukan tanggal dan perusahaan untuk transaksi kas harian."
        icon={CalendarDays}
        defaultExpanded={true}
      >
        <div className="grid gap-5 md:grid-cols-2">
          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel className="text-sm font-medium">
                  Tanggal Transaksi <RequiredMark />
                </FormLabel>
                <FormControl>
                  <DatePicker
                    value={field.value instanceof Date ? field.value : null}
                    onChange={(date) => field.onChange(date ?? new Date(''))}
                    disabled={isBusy}
                    placeholder="Pilih tanggal transaksi"
                    className="h-10 w-full bg-white"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormItem>
            <FormLabel className="text-sm font-medium">Perusahaan</FormLabel>
            <div className="flex h-10 items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700 font-medium">
              {selectedCompany?.name ?? 'Perusahaan belum dipilih'}
            </div>
          </FormItem>
        </div>

        <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-6">
            <FormField
              control={form.control}
              name="has_liability"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center space-x-2.5 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={Boolean(field.value)}
                      onCheckedChange={(checked) => {
                        const isChecked = Boolean(checked);
                        field.onChange(isChecked);
                        if (isChecked) {
                          form.setValue('is_liability_payment', false, { shouldValidate: true });
                          form.setValue('flow_type', 'normal', { shouldValidate: true });
                          form.setValue('cash_liability_id', null, { shouldValidate: true });
                        } else {
                          form.setValue('due_date', null, { shouldValidate: true });
                        }
                      }}
                      disabled={isBusy}
                    />
                  </FormControl>
                  <FormLabel className="text-sm font-medium text-slate-800 cursor-pointer">
                    {activeType === 'credit' ? 'Tandai Sebagai Piutang' : 'Tandai Sebagai Hutang'}
                  </FormLabel>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_liability_payment"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center space-x-2.5 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={Boolean(field.value)}
                      onCheckedChange={(checked) => {
                        const isChecked = Boolean(checked);
                        field.onChange(isChecked);
                        form.setValue('flow_type', isChecked ? 'liability_payment' : 'normal', {
                          shouldValidate: true,
                        });
                        if (isChecked) {
                          form.setValue('has_liability', false, { shouldValidate: true });
                          form.setValue('due_date', null, { shouldValidate: true });
                        } else {
                          form.setValue('cash_liability_id', null, { shouldValidate: true });
                        }
                      }}
                      disabled={isBusy}
                    />
                  </FormControl>
                  <FormLabel className="text-sm font-medium text-slate-800 cursor-pointer">
                    {activeType === 'credit' ? 'Tandai Sebagai Pembayaran Piutang' : 'Tandai Sebagai Pembayaran Hutang'}
                  </FormLabel>
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="flow_type"
            render={({ field }) => (
              <input
                type="hidden"
                value={isLiabilityPayment ? 'liability_payment' : field.value || 'normal'}
                onChange={field.onChange}
              />
            )}
          />

          {hasLiability && (
            <div className="space-y-4">
              <div className="grid gap-5 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="due_date"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-sm font-medium">
                        Tanggal Jatuh Tempo (opsional)
                      </FormLabel>
                      <FormControl>
                        <DatePicker
                          value={field.value instanceof Date ? field.value : null}
                          onChange={(date) => field.onChange(date ?? null)}
                          disabled={isBusy}
                          placeholder="Pilih tanggal jatuh tempo"
                          className="h-10 w-full bg-white"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="liability_category"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-sm font-medium">
                        {activeType === 'credit' ? 'Kategori Piutang' : 'Kategori Hutang'}
                      </FormLabel>
                      <Select
                        value={field.value || 'general'}
                        onValueChange={field.onChange}
                        disabled={isBusy}
                      >
                        <FormControl>
                          <SelectTrigger className="h-10 w-full bg-white">
                            <SelectValue placeholder="Pilih kategori" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {LIABILITY_CATEGORY_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value} maxLength={50}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="flex items-start gap-2.5 rounded-md border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <span>
                  Ketika data kas harian ini ditandai sebagai {activeType === 'credit' ? 'piutang' : 'hutang'}, transaksi ini akan otomatis ditambahkan dan ditandai ke dalam daftar <strong>{activeType === 'credit' ? 'Data Piutang' : 'Data Hutang'}</strong>.
                </span>
              </div>
            </div>
          )}

          {isLiabilityPayment && (
            <div className="grid gap-5 md:grid-cols-2">
              <FormField
                control={form.control}
                name="cash_liability_id"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-sm font-medium">
                      {activeType === 'credit' ? 'Data Piutang' : 'Data Hutang'} <RequiredMark />
                    </FormLabel>
                    <FormControl>
                      <SearchableSelect
                        options={cashLiabilityOptions}
                        value={field.value ? String(field.value) : ''}
                        onChange={(val) => {
                          const nextId = val ? Number(val) : null;
                          field.onChange(nextId);
                          const nextLiability = cashLiabilityList.find((item) => Number(item.id) === Number(nextId));
                          if (nextLiability) {
                            const nextCurrency = nextLiability.cash_flow?.is_usd_transaction ? 'usd' : 'idr';
                            const cashes = form.getValues('cash_flow_cashes') || [];
                            cashes.forEach((row, idx) => {
                              const kas = kasList.find((k) => Number(k.id) === Number(row.cash_id));
                              if (kas && (kas.currency_type || 'idr').toLowerCase() !== nextCurrency) {
                                form.setValue(`cash_flow_cashes.${idx}.cash_id`, 0, { shouldValidate: true });
                              }
                            });
                          }
                        }}
                        placeholder="Pilih data hutang"
                        searchPlaceholder="Cari kode atau catatan hutang..."
                        emptyText="Data hutang tidak ditemukan"
                        loading={cashLiabilitiesQuery.isLoading}
                        disabled={isBusy}
                        allowClear
                        clearLabel="-- Pilih Data Hutang --"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}
        </div>
      </CollapsibleBox>

      {/* Section 2: Informasi Nominal Transaksi */}
      <CollapsibleBox
        title="Informasi Nominal Transaksi"
        description="Pilih data kas, nominal, serta tipe transaksi (Debit/Kredit)."
        icon={Coins}
        defaultExpanded={true}
      >
        <div className="space-y-6">
          {isLiabilityPayment && (
            <div className="space-y-2">
              <div className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  <strong>Perhatian Pembayaran Hutang:</strong> Kas yang dipilih pada rincian kas transaksi harus memiliki kurensi yang sama
                  {liabilityValidation.expectedCurrency
                    ? ` (${liabilityValidation.expectedCurrency.toUpperCase()}) `
                    : ' (IDR atau USD) '}
                  dengan transaksi hutang yang dipilih
                  {liabilityValidation.maxNominal !== null
                    ? `. Maksimal nominal yang dapat dibayarkan: ${currenciesFormat(liabilityValidation.expectedCurrency ?? 'idr', liabilityValidation.maxNominal)}.`
                    : '.'}
                </span>
              </div>

              {liabilityValidation.isExceeding && liabilityValidation.maxNominal !== null && (
                <div className="flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 font-medium">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>
                    Total nominal transaksi ({currenciesFormat(liabilityValidation.expectedCurrency ?? 'idr', liabilityValidation.currentNominal)}) tidak boleh melebihi sisa nominal data hutang ({currenciesFormat(liabilityValidation.expectedCurrency ?? 'idr', liabilityValidation.maxNominal)}).
                  </span>
                </div>
              )}

              {liabilityValidation.hasCurrencyMismatch && liabilityValidation.expectedCurrency && (
                <div className="flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 font-medium">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>
                    Terdapat kas yang dipilih dengan kurensi berbeda. Harap pilih kas dengan kurensi {liabilityValidation.expectedCurrency.toUpperCase()}.
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Rincian Kas Transaksi</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Semua rincian kas harus memiliki tipe transaksi yang sama (seluruhnya Debit atau Kredit).
              </p>
            </div>
            <Button
              type="button"
              variant="default"
              onClick={() => {
                append({
                  cash_id: 0,
                  amount: 0,
                  amount_original: 0,
                  type: firstRowType,
                });
              }}
              disabled={isBusy || (kasList.length > 0 && watchedCashes.length >= kasList.length)}
              title={kasList.length > 0 && watchedCashes.length >= kasList.length ? 'Semua kas yang tersedia sudah dipilih' : undefined}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Tambah Rincian Pembayaran
            </Button>
          </div>

          <div className="space-y-4">
            {fields.map((fieldItem, index) => {
              const selectedCashId = form.watch(`cash_flow_cashes.${index}.cash_id`);
              const selectedKas = kasList.find((k) => Number(k.id) === Number(selectedCashId));
              const rowCurrencyCode = (selectedKas?.currency_type || 'idr').toUpperCase();
              const rowCurrencySymbol = selectedKas?.currency_symbol ?? null;
              const isNonIdrCash = rowCurrencyCode !== 'IDR';

              return (
                <div
                  key={fieldItem.id}
                  className="relative rounded-lg border border-slate-200 bg-slate-50/40 p-4 transition-colors hover:border-slate-300"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                    {/* Data Kas */}
                    <div className="md:col-span-5">
                      <FormField
                        control={form.control}
                        name={`cash_flow_cashes.${index}.cash_id`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-medium text-slate-700">
                              Data Kas <RequiredMark />
                            </FormLabel>
                            <Select
                              value={field.value ? String(field.value) : ''}
                              onValueChange={(val) => {
                                const nextCashId = Number(val);
                                field.onChange(nextCashId);
                                const nextKas = kasList.find((k) => Number(k.id) === nextCashId);
                                const nextIsNonIdr = (nextKas?.currency_type || 'idr').toUpperCase() !== 'IDR';
                                if (!nextIsNonIdr) {
                                  const currentAmount = Number(form.getValues(`cash_flow_cashes.${index}.amount`) || 0);
                                  form.setValue(`cash_flow_cashes.${index}.amount_original`, currentAmount);
                                }
                              }}
                              disabled={isBusy || isKasLoading}
                            >
                              <FormControl>
                                <SelectTrigger className="h-10 bg-white">
                                  <SelectValue placeholder="Pilih Kas" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {isKasLoading && <SelectItem value="loading" disabled>Memuat kas...</SelectItem>}
                                {kasList.map((kas) => {
                                  const isUsd = (kas.currency_type || '').toLowerCase() === 'usd';
                                  const isSelectedElsewhere = watchedCashes.some(
                                    (item, itemIdx) => itemIdx !== index && Number(item.cash_id) === Number(kas.id) && Number(kas.id) > 0,
                                  );
                                  const isCurrencyMismatch = Boolean(
                                    liabilityValidation.expectedCurrency &&
                                    (kas.currency_type || 'idr').toLowerCase() !== liabilityValidation.expectedCurrency,
                                  );
                                  return (
                                    <SelectItem key={kas.id} value={String(kas.id)} disabled={isSelectedElsewhere || isCurrencyMismatch}>
                                      <span className="flex items-center gap-2">
                                        <span className="font-medium">{kas.cash_name || kas.code}</span>
                                        <Badge
                                          variant="outline"
                                          className={
                                            isUsd
                                              ? 'border-blue-200 bg-blue-50 text-blue-700 text-[10px]'
                                              : 'border-slate-200 bg-slate-100 text-slate-700 text-[10px]'
                                          }
                                        >
                                          {isUsd ? 'USD' : 'IDR'}
                                        </Badge>
                                        {isSelectedElsewhere && (
                                          <span className="text-[10px] text-slate-400 italic">(Sudah dipilih)</span>
                                        )}
                                        {!isSelectedElsewhere && isCurrencyMismatch && liabilityValidation.expectedCurrency && (
                                          <span className="text-[10px] text-rose-500 italic">
                                            (Hanya {liabilityValidation.expectedCurrency.toUpperCase()})
                                          </span>
                                        )}
                                      </span>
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

                    {/* Tipe Transaksi (Debit / Kredit) */}
                    <div className="md:col-span-3">
                      <FormField
                        control={form.control}
                        name={`cash_flow_cashes.${index}.type`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-medium text-slate-700">
                              Tipe Transaksi <RequiredMark />
                            </FormLabel>
                            {index === 0 ? (
                              <>
                                <Select
                                  value={liabilityValidation.forcedType ?? (field.value || firstRowType)}
                                  onValueChange={(val: 'debet' | 'credit') => {
                                    if (liabilityValidation.forcedType) return;
                                    setTransactionTypeState(val);
                                    field.onChange(val);
                                    // Data pertama dibuat acuan: sync seluruh baris ke tipe yang sama
                                    const cashes = form.getValues('cash_flow_cashes') || [];
                                    cashes.forEach((_, idx) => {
                                      form.setValue(`cash_flow_cashes.${idx}.type`, val, {
                                        shouldValidate: true,
                                        shouldDirty: true,
                                      });
                                    });
                                  }}
                                  disabled={isBusy || Boolean(liabilityValidation.forcedType)}
                                >
                                  <FormControl>
                                    <SelectTrigger
                                      className={
                                        liabilityValidation.forcedType
                                          ? 'h-10 bg-slate-50 cursor-not-allowed opacity-85'
                                          : 'h-10 bg-white'
                                      }
                                    >
                                      <SelectValue placeholder="Pilih Tipe" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    <SelectItem value="debet" disabled={liabilityValidation.forcedType === 'credit'}>
                                      Debit
                                    </SelectItem>
                                    <SelectItem value="credit" disabled={liabilityValidation.forcedType === 'debet'}>
                                      Kredit
                                    </SelectItem>
                                  </SelectContent>
                                </Select>
                                {liabilityValidation.forcedType && (
                                  <p className="text-[10px] text-amber-600 mt-1">
                                    Otomatis ke {liabilityValidation.forcedType === 'credit' ? 'Kredit' : 'Debit'} (berlawanan dengan data hutang)
                                  </p>
                                )}
                              </>
                            ) : (
                              <>
                                <Select
                                  value={firstRowType}
                                  disabled={true}
                                >
                                  <FormControl>
                                    <SelectTrigger
                                      className="h-10 bg-slate-50 cursor-not-allowed opacity-80"
                                      title="Mengikuti tipe transaksi data pertama"
                                    >
                                      <SelectValue placeholder="Pilih Tipe" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    <SelectItem value="debet">
                                      Debit
                                    </SelectItem>
                                    <SelectItem value="credit">
                                      Kredit
                                    </SelectItem>
                                  </SelectContent>
                                </Select>
                                <p className="text-[10px] text-slate-400 mt-1">Mengikuti tipe transaksi data pertama</p>
                              </>
                            )}
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* Nominal */}
                    <div className="md:col-span-3">
                      <FormField
                        control={form.control}
                        name={`cash_flow_cashes.${index}.amount`}
                        render={({ field }) => {
                          const otherRowsNominal = watchedCashes.reduce((sum, item, idx) => {
                            if (idx === index) return sum;
                            const kas = kasList.find((k) => Number(k.id) === Number(item.cash_id));
                            const rowCurrency = (kas?.currency_type || 'idr').toLowerCase();
                            if (liabilityValidation.expectedCurrency && rowCurrency !== liabilityValidation.expectedCurrency) {
                              return sum;
                            }
                            return sum + Number(item.amount || 0);
                          }, 0);
                          const rowMaxNominal =
                            liabilityValidation.maxNominal !== null
                              ? Math.max(0, liabilityValidation.maxNominal - otherRowsNominal)
                              : undefined;

                          return (
                            <FormItem>
                              <FormLabel className="text-xs font-medium text-slate-700">
                                Nominal ({rowCurrencyCode}) <RequiredMark />
                              </FormLabel>
                              <FormControl>
                                <MoneyInput
                                  currency={rowCurrencyCode}
                                  currencySymbol={rowCurrencySymbol}
                                  value={field.value}
                                  max={rowMaxNominal}
                                  onChangeValue={(val) => {
                                    field.onChange(val);
                                    if (!isNonIdrCash) {
                                      form.setValue(`cash_flow_cashes.${index}.amount_original`, val, {
                                        shouldDirty: true,
                                        shouldValidate: true,
                                      });
                                    }
                                  }}
                                  disabled={isBusy}
                                  placeholder="0"
                                  className="h-10 bg-white"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          );
                        }}
                      />
                    </div>

                    {/* Tombol Hapus Baris */}
                    <div className="flex md:h-10 items-end justify-end md:col-span-1">
                      {fields.length > 1 ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => remove(index)}
                          disabled={isBusy}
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
                          name={`cash_flow_cashes.${index}.amount_original`}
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
                                  disabled={isBusy}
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

          {/* Live Summary Box */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-700">Total Nominal:</span>
                {totalSummary.byCurrency.filter((entry) => entry.total > 0).length > 0 ? (
                  totalSummary.byCurrency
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
              {activeType && (
                <span className="text-slate-500">
                  Tipe Terpilih: <strong className="uppercase">{activeType === 'debet' ? 'Debit' : 'Kredit'}</strong>
                </span>
              )}
            </div>
          </div>
        </div>
      </CollapsibleBox>

      {/* Section 3: Informasi Tambahan & Bukti */}
      <CollapsibleBox
        title="Informasi Tambahan & Bukti"
        description="Tambahkan keterangan transaksi dan unggah bukti pembayaran bila ada."
        icon={FileText}
        defaultExpanded={true}
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <FormField
            control={form.control}
            name="note"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm font-medium">
                  Keterangan <RequiredMark />
                </FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Masukkan keterangan transaksi kas..."
                    className="min-h-32 resize-none bg-white"
                    disabled={isBusy}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="payment_proof"
            render={() => (
              <FormItem>
                <FormLabel className="text-sm font-medium">Bukti Pembayaran (opsional)</FormLabel>
                <FormControl>
                  <FileInput
                    value={paymentProof}
                    existingUrl={existingPaymentProof}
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
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </CollapsibleBox>

      {/* Footer Action Buttons */}
      {onCancel ? (
        <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isBusy}>
            Batal
          </Button>
          <Button
            type="submit"
            variant="default"
            disabled={isBusy || liabilityValidation.isExceeding || liabilityValidation.hasCurrencyMismatch}
            className="bg-orange-600 hover:bg-orange-700 text-white"
          >
            {isBusy ? <LoadingState variant="inline" text="Menyimpan..." iconClassName="text-white" /> : <>{submitLabel}</>}
          </Button>
        </div>
      ) : null}
    </div>
  );

  if (!wrapWithForm) return <Form {...form}>{formContent}</Form>;

  return (
    <Form {...form}>
      <form id={id} onSubmit={form.handleSubmit(handleValidatedSubmit)}>
        {formContent}
      </form>
    </Form>
  );
}
