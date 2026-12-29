import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Search, Plus, Save, ChevronRight } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { InputDate } from '@/components/ui/input-date';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { MoneyInput } from '@/components/ui/money-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCompany } from '@/contexts/CompanyContext';
import { useKas } from '@/hooks/useKas';
import { usePurchaseById, useUnitTransactionItemDetailsData } from '@/hooks/usePurchase';
import { useSalesById } from '@/hooks/useSales';
import { useCreateRefund, useUpdateRefund, useRefundDetail, useUnitTransactionRefundNominal } from '@/hooks/useRefundAdministrasi';
import { RefundNominalBreakdown, RefundNominalTotalButton } from './RefundNominalHint';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { CopyBox } from '@/components/ui/copy-box';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { toast } from 'sonner';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { ReferenceLink } from '@/components/ui/reference-link';
import { LoadingState } from '@/components/ui/loading-state';
import RequiredMark from '@/components/ui/required-mark';
import { isKasDisabledForTransaction } from '@/utils/payment-helpers';
import { applyApiFormErrors } from '@/utils/apiErrorHandler';
import { cn, resolveResourceUuid } from '@/lib/utils';

const refundFormSchema = z.object({
  unit_transaction_id: z.string().min(1, 'Transaksi harus dipilih'),
  refund_date: z.string().min(1, 'Tanggal refund harus diisi'),
  refund_amount: z.number().min(1, 'Nominal refund harus lebih dari 0'),
  note: z.string().min(1, 'Catatan / Alasan refund harus diisi'),
  unit_transaction_item_detail_ids: z.array(z.number()),
  cash_id: z.string().min(1, 'Akun kas/bank wajib dipilih'),
});

type RefundFormValues = z.infer<typeof refundFormSchema>;

interface PurchaseRefundFormPageContentProps {
  mode: 'create' | 'edit';
  refundId?: string;
  transactionType?: 'purchase' | 'sales';
}

export default function PurchaseRefundFormPageContent({
  mode,
  refundId,
  transactionType = 'purchase',
}: PurchaseRefundFormPageContentProps) {
  const isPurchase = transactionType === 'purchase';
  const txLabel = isPurchase ? 'Pembelian' : 'Penjualan';
  const txRouteBase = isPurchase ? 'pembelian-unit' : 'penjualan-unit';
  const refundRouteBase = isPurchase ? 'refund-beli' : 'refund-jual';
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';
  const { companyId } = useCompany();
  const kasQuery = useKas(companyId ?? undefined);
  const kasOptions = useMemo(() => {
    const list = kasQuery.data?.data ?? [];
    return Array.isArray(list) ? list : [];
  }, [kasQuery.data?.data]);

  // Search filter states for items checkbox table
  const [filterColor, setFilterColor] = useState('');
  const [filterMachineNumber, setFilterMachineNumber] = useState('');
  const [filterChassisNumber, setFilterChassisNumber] = useState('');

  const debouncedColor = useDebouncedValue(filterColor, 300);
  const debouncedMachine = useDebouncedValue(filterMachineNumber, 300);
  const debouncedChassis = useDebouncedValue(filterChassisNumber, 300);

  const createMutation = useCreateRefund();
  const updateMutation = useUpdateRefund();

  // Edit Mode Query
  const refundDetailQuery = useRefundDetail(refundId);
  const existingRefund = refundDetailQuery.data;

  const form = useForm<RefundFormValues>({
    resolver: zodResolver(refundFormSchema),
    defaultValues: {
      unit_transaction_id: '',
      refund_date: new Date().toISOString().slice(0, 10),
      refund_amount: 0,
      note: '',
      unit_transaction_item_detail_ids: [],
      cash_id: '',
    },
  });

  const selectedTransactionId = form.watch('unit_transaction_id');
  const rawSelectedIds = form.watch('unit_transaction_item_detail_ids');
  const selectedIds = useMemo(() => rawSelectedIds ?? [], [rawSelectedIds]);

  // Load Parent Transaction Details & Refund Nominal from API
  const { data: purchaseParent, isLoading: isLoadingPurchaseParent } = usePurchaseById(
    isPurchase ? selectedTransactionId : '',
  );
  const { data: salesParent, isLoading: isLoadingSalesParent } = useSalesById(
    !isPurchase ? selectedTransactionId : '',
  );
  const parentPurchase = (isPurchase ? purchaseParent : salesParent) as any;
  const isLoadingParent = isPurchase ? isLoadingPurchaseParent : isLoadingSalesParent;
  const isParentPaid = useMemo(() => {
    if (!parentPurchase) return true;
    return Boolean(
      parentPurchase.is_paid ??
        parentPurchase.isPaid ??
        parentPurchase.billing_summary?.is_paid ??
        parentPurchase.unit_transaction_billing?.is_paid,
    );
  }, [parentPurchase]);
  const refundNominalQuery = useUnitTransactionRefundNominal(selectedTransactionId);
  const isUsdTransaction = Boolean(
    refundNominalQuery.data?.is_usd_transaction ||
    parentPurchase?.is_usd_transaction ||
    (parentPurchase as any)?.is_usd_trasnaction
  );
  const currencyCode = isUsdTransaction ? 'usd' : 'idr';

  const parentTotalNominal = useMemo(() => {
    if (!parentPurchase) return 0;
    const isUsd = Boolean(
      parentPurchase.is_usd_transaction ||
      (parentPurchase as any)?.is_usd_trasnaction
    );
    if (isUsd) {
      return Number(
        parentPurchase.transaction_price_usd_total ??
        parentPurchase.unit_transaction_price_usd_total ??
        0
      );
    }
    return Number(
      parentPurchase.transaction_bruto_total ??
      parentPurchase.unit_transaction_bruto_total ??
      parentPurchase.bruto_total ??
      parentPurchase.totalPurchase ??
      0
    );
  }, [parentPurchase]);

  // Fetch Items from requested endpoint: /wapi/transaction/unit-transaction/unit-transaction/:id/get-item-details
  const { data: itemDetails = [], isLoading: isLoadingItems } = useUnitTransactionItemDetailsData(
    selectedTransactionId,
    {
      in_stock: isPurchase,
      color: debouncedColor || undefined,
      machine_number: debouncedMachine || undefined,
      chassis_number: debouncedChassis || undefined,
      status: 'normal',
    }
  );

  // Prepopulate query params or existing refund values
  useEffect(() => {
    if (router.query.unit_transaction_id && mode === 'create') {
      form.setValue('unit_transaction_id', String(router.query.unit_transaction_id));
    }
  }, [router.query.unit_transaction_id, mode, form]);

  useEffect(() => {
    if (mode === 'edit' && existingRefund) {
      form.reset({
        unit_transaction_id: resolveResourceUuid(existingRefund.transaction) || resolveResourceUuid(existingRefund.unit_transaction) || String(existingRefund.unit_transaction_id ?? ''),
        refund_date: existingRefund.refund_date?.slice(0, 10) || new Date().toISOString().slice(0, 10),
        refund_amount: Number(existingRefund.refund_amount || 0),
        note: existingRefund.note || '',
        unit_transaction_item_detail_ids: (existingRefund.items ?? []).map((item: any) =>
          Number(item.unit_transaction_item_detail_id ?? item.pivot?.unit_transaction_item_detail_id ?? item.id)
        ),
        cash_id: String(existingRefund.cash_id ?? existingRefund.payments?.[0]?.cash_id ?? ''),
      });
    }
  }, [existingRefund, mode, form]);

  // Combine items to resolve prices from parent transaction
  const mappedItems = useMemo(() => {
    return itemDetails.map((detail) => {
      // Find matching item in transaction details to get price
      const parentItem = parentPurchase?.units?.find(
        (unit: any) => String(unit.typeUnitId) === String(detail.unit_transaction_item_id)
      ) || parentPurchase?.unit_transaction_items?.find(
        (item: any) => Number(item.id) === Number(detail.unit_transaction_item_id)
      );

      const resolvedPrice = isUsdTransaction
        ? Number(detail.price_usd ?? parentItem?.price_per_unit_usd ?? parentItem?.price_usd ?? detail.price ?? 0)
        : Number(detail.price !== undefined ? detail.price : (parentItem?.price ?? 0));

      return {
        ...detail,
        price: resolvedPrice,
      };
    });
  }, [itemDetails, parentPurchase, isUsdTransaction]);

  // Calculations for Summary
  const selectedItemsPriceSum = useMemo(() => {
    return mappedItems
      .filter((item) => selectedIds.includes(Number(item.id)))
      .reduce((sum, item) => sum + Number(item.price || 0), 0);
  }, [mappedItems, selectedIds]);

  const toggleItem = useCallback((id: number, checked: boolean) => {
    if (checked) {
      form.setValue('unit_transaction_item_detail_ids', [...selectedIds, id]);
    } else {
      form.setValue('unit_transaction_item_detail_ids', selectedIds.filter((item) => item !== id));
    }
  }, [selectedIds, form]);

  const allSelected = mappedItems.length > 0 && mappedItems.every((item) => selectedIds.includes(Number(item.id)));

  const toggleAllItems = useCallback((checked: boolean) => {
    if (checked) {
      form.setValue('unit_transaction_item_detail_ids', mappedItems.map((item) => Number(item.id)));
    } else {
      form.setValue('unit_transaction_item_detail_ids', []);
    }
  }, [mappedItems, form]);

  const onSubmit = async (values: RefundFormValues) => {
    if (parentPurchase && !isParentPaid) {
      toast.error('Fitur refund hanya dapat diakses ketika transaksi sudah lunas.');
      return;
    }

    if (mode === 'create' && refundNominalQuery.data && values.refund_amount > Number(refundNominalQuery.data.total_after_refund ?? 0)) {
      form.setError('refund_amount', {
        type: 'manual',
        message: `Nominal refund melebihi sisa yang dapat direfund (${currenciesFormat(currencyCode, Number(refundNominalQuery.data.total_after_refund ?? 0))})`,
      });
      return;
    }

    let newRefundId = null;
    const payloadTransactionId = String(parentPurchase?.id ?? values.unit_transaction_id);
    try {
      if (mode === 'create') {
        const response = await createMutation.mutateAsync({
          unit_transaction_id: payloadTransactionId,
          refund_date: values.refund_date,
          refund_amount: values.refund_amount,
          note: values.note,
          unit_transaction_item_detail_ids: values.unit_transaction_item_detail_ids,
          cash_id: values.cash_id || undefined,
        });
        toast.success('Data refund berhasil dibuat');
        newRefundId = resolveResourceUuid(response);
      } else {
        if (!refundId) return;
        await updateMutation.mutateAsync({
          id: refundId,
          payload: {
            unit_transaction_id: payloadTransactionId,
            refund_date: values.refund_date,
            refund_amount: values.refund_amount,
            note: values.note,
            unit_transaction_item_detail_ids: values.unit_transaction_item_detail_ids,
            cash_id: values.cash_id || undefined,
          },
        });
        toast.success('Data refund berhasil diperbarui');
        newRefundId = refundId;
      }

      router.push(`/dashboard/${slug}/transaksi/${txRouteBase}/${encodeURIComponent(values.unit_transaction_id)}/refund/${encodeURIComponent(String(newRefundId))}`);
    } catch (error: any) {
      toast.error(
        applyApiFormErrors(error, form.setError, {
          knownFields: Object.keys(form.getValues()),
        }) || 'Gagal menyimpan data refund',
      );
    }
  };

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      {
        header: (
          <Checkbox
            checked={allSelected}
            onCheckedChange={(checked) => toggleAllItems(Boolean(checked))}
          />
        ),
        alignment: 'left',
        cell: (item) => (
          <Checkbox
            checked={selectedIds.includes(Number(item.id))}
            onCheckedChange={(checked) => toggleItem(Number(item.id), Boolean(checked))}
          />
        ),
      },
      {
        header: 'NAMA TIPE UNIT',
        accessorKey: 'unit_type_name',
        sortable: true,
        cell: (item) => item?.unit_type_name ? <ReferenceLink href={`/dashboard/${slug}/master/tipe-unit?search=${item?.unit_type_name}`}>{item?.unit_type_name}</ReferenceLink> : '-'
      },
      {
        header: 'WARNA',
        accessorKey: 'color',
        sortable: true,
      },
      {
        header: 'NOMOR MESIN',
        accessorKey: 'machine_number',
        sortable: true,
        cell: (item) => <CopyBox text={item.machine_number} />,
      },
      {
        header: 'NOMOR RANGKA',
        accessorKey: 'chassis_number',
        sortable: true,
        cell: (item) => <CopyBox text={item.chassis_number} />,
      },
      {
        header: 'STATUS',
        accessorKey: 'status',
        sortable: true,
        cell: (item) => (
          <Badge variant="outline" className="font-semibold capitalize">
            {item.status || '-'}
          </Badge>
        ),
      },
      {
        header: 'HARGA',
        accessorKey: 'price',
        sortable: true,
        cell: (item) => currenciesFormat(currencyCode, Number(item.price || 0)),
      },
    ],
    [slug, selectedIds, allSelected, toggleAllItems, toggleItem, currencyCode]
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* BREADCRUMB HEADER */}
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <span className="hover:text-slate-800 cursor-pointer" onClick={() => router.push(`/dashboard/${slug}/transaksi/${txRouteBase}/${parentPurchase?.uuid || parentPurchase?.id || selectedTransactionId}`)}>
            {txLabel} Unit
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          <span className="hover:text-slate-800 cursor-pointer" onClick={() => router.push(`/dashboard/${slug}/transaksi/${refundRouteBase}?unit_transaction_id=${parentPurchase?.uuid || parentPurchase?.id || selectedTransactionId}`)}>
            Data Refund {txLabel}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          <span className="font-medium text-slate-800">{mode === 'edit' ? `Edit Data Refund ${txLabel}` : `Tambah Data Refund ${txLabel}`}</span>
        </div>

        {/* HEADLINE & ACTIONS */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <Button onClick={() => router.push(`/dashboard/${slug}/transaksi/${refundRouteBase}?unit_transaction_id=${parentPurchase?.uuid || parentPurchase?.id || selectedTransactionId}`)} variant="ghost" size="sm" className="h-9 w-9 rounded-md border border-slate-200 hover:bg-slate-50 cursor-pointer p-0">
              <ArrowLeft className="h-4 w-4 text-slate-700" />
            </Button>
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold text-slate-900">{mode === 'edit' ? `Edit Data Refund ${txLabel}` : `Tambah Data Refund ${txLabel}`}</h1>
              <div className="text-sm text-muted-foreground flex items-center gap-2">
                <span>{isPurchase ? 'Kode Beli:' : 'Kode Jual:'}</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-orange-600 hover:text-orange-700">{parentPurchase?.code}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Main Forms Card */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Form Fields Card */}
          <div className="lg:col-span-1 space-y-6">
            <div className="rounded-md border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <h2 className="text-lg font-semibold text-slate-900 border-b pb-2">Informasi Refund</h2>

              {/* Unit Transaction ID Select */}
              <div className="space-y-2">
                <Label>Pilih Transaksi {txLabel}<RequiredMark /></Label>
                <Input value={parentPurchase?.code || 'Memuat...'} disabled required className="bg-slate-50 font-medium" />
                {form.formState.errors.unit_transaction_id && (
                  <p className="text-xs text-red-500">{form.formState.errors.unit_transaction_id.message}</p>
                )}
              </div>

              {/* Date Input */}
              <div className="space-y-2">
                <Label>Tanggal Refund<RequiredMark /></Label>
                <InputDate
                  required
                  value={form.watch('refund_date')}
                  onChange={(e) => form.setValue('refund_date', e.target.value, { shouldValidate: true })}
                />
                {form.formState.errors.refund_date && (
                  <p className="text-xs text-red-500">{form.formState.errors.refund_date.message}</p>
                )}
              </div>

              {/* Cash Account Select */}
              <div className="space-y-2">
                <Label>Akun Kas / Bank (Pengembalian Dana)<RequiredMark /></Label>
                <Select
                  required
                  value={form.watch('cash_id') || ''}
                  onValueChange={(val) => form.setValue('cash_id', val, { shouldValidate: true })}
                >
                  <SelectTrigger className="h-9 w-full rounded-md border-slate-300 bg-white text-sm">
                    <SelectValue placeholder={kasQuery.isLoading ? 'Memuat kas...' : 'Pilih akun kas/bank'} />
                  </SelectTrigger>
                  <SelectContent>
                    {kasOptions.map((k) => {
                      const isUsdKas = String(k.currency_type || '').toLowerCase() === 'usd';
                      const isDisabled = isKasDisabledForTransaction(k.currency_type, isUsdTransaction, false);
                      return (
                        <SelectItem
                          key={k.id}
                          value={String(k.id)}
                          disabled={isDisabled}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span>{k.cash_name || `${k.code} - ${k.description}`}</span>
                            <Badge
                              variant="outline"
                              className={cn(
                                'text-[10px] font-semibold uppercase',
                                isUsdKas
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                  : 'border-slate-200 bg-slate-50 text-slate-600',
                              )}
                            >
                              {k.currency_type || 'IDR'}
                            </Badge>
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                {form.formState.errors.cash_id && (
                  <p className="text-xs text-red-500">{form.formState.errors.cash_id.message}</p>
                )}
              </div>

              {/* Refund Amount Input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Label>Nominal Refund ({isUsdTransaction ? 'USD' : 'IDR'}) <RequiredMark /></Label>
                    <RefundNominalTotalButton
                      currencyCode={currencyCode}
                      refundNominal={refundNominalQuery.data}
                      fallbackTotal={parentTotalNominal}
                      isLoading={refundNominalQuery.isLoading}
                      onSelectAmount={(amount) => form.setValue('refund_amount', amount, { shouldValidate: true })}
                    />
                  </div>
                  {selectedItemsPriceSum > 0 && (
                    <button
                      type="button"
                      onClick={() => form.setValue('refund_amount', selectedItemsPriceSum, { shouldValidate: true })}
                      className="text-xs text-blue-600 font-medium hover:underline cursor-pointer"
                    >
                      Gunakan Total Unit ({currenciesFormat(currencyCode, selectedItemsPriceSum)})
                    </button>
                  )}
                </div>
                <MoneyInput
                  required
                  value={form.watch('refund_amount')}
                  onChangeValue={(val) => form.setValue('refund_amount', val, { shouldValidate: true })}
                  currency={isUsdTransaction ? 'USD' : 'IDR'}
                  placeholder={isUsdTransaction ? '$ ' : 'Rp. '}
                />
                <RefundNominalBreakdown currencyCode={currencyCode} refundNominal={refundNominalQuery.data} />
                {form.formState.errors.refund_amount && (
                  <p className="text-xs text-red-500">{form.formState.errors.refund_amount.message}</p>
                )}
              </div>

              {/* Notes Input */}
              <div className="space-y-2">
                <Label>Catatan / Alasan<RequiredMark /></Label>
                <Textarea
                  required
                  placeholder="Ketik keterangan cacat, kerusakan, dll..."
                  value={form.watch('note')}
                  onChange={(e) => form.setValue('note', e.target.value, { shouldValidate: true })}
                  rows={4}
                />
                {form.formState.errors.note && (
                  <p className="text-xs text-red-500">{form.formState.errors.note.message}</p>
                )}
              </div>

              {/* QTY & Summary Indicators */}
              <div className="pt-2 border-t flex flex-col gap-2 text-sm text-slate-600">
                <div className="flex justify-between">
                  <span>Jumlah Unit Terpilih:</span>
                  <span className="font-semibold text-slate-900">{selectedIds.length} Unit</span>
                </div>
                <div className="flex justify-between">
                  <span>Total Harga Unit:</span>
                  <span className="font-semibold text-slate-900">{currenciesFormat(currencyCode, selectedItemsPriceSum)}</span>
                </div>
              </div>

              {/* Actions Save */}
              <Button
                size="sm"
                onClick={form.handleSubmit(onSubmit)}
                disabled={createMutation.isPending || updateMutation.isPending}
                className="gap-2 py-5 rounded-md btn-primary!"
              >
                {createMutation.isPending || updateMutation.isPending ? (
                  <LoadingState variant="inline" text={null} />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {mode === 'edit' ? 'Simpan Perubahan' : `Simpan Refund ${isPurchase ? 'Beli' : 'Jual'}`}
              </Button>
            </div>
          </div>

          {/* Unit Details Checkbox Table */}
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-md border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b pb-3 gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Unit Transaksi {txLabel}</h2>
                  <p className="text-xs text-slate-500">Pilih unit yang ingin direfund</p>
                </div>
              </div>

              {/* Search Filters for Table */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-md border border-slate-100">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-slate-500">Warna</span>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <Input
                      value={filterColor}
                      onChange={(e) => setFilterColor(e.target.value)}
                      placeholder="Cari warna..."
                      className="pl-8 h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-xs font-semibold text-slate-500">Nomor Mesin</span>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <Input
                      value={filterMachineNumber}
                      onChange={(e) => setFilterMachineNumber(e.target.value)}
                      placeholder="Cari nomor mesin..."
                      className="pl-8 h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-xs font-semibold text-slate-500">Nomor Rangka</span>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <Input
                      value={filterChassisNumber}
                      onChange={(e) => setFilterChassisNumber(e.target.value)}
                      placeholder="Cari nomor rangka..."
                      className="pl-8 h-9 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* The BaseTable Checkbox list */}
              {selectedTransactionId ? (
                <BaseTable
                  data={mappedItems}
                  columns={columns}
                  loading={isLoadingItems || isLoadingParent}
                />
              ) : (
                <div className="h-48 flex flex-col items-center justify-center border border-dashed rounded-md text-slate-400 text-sm">
                  Silakan pilih transaksi {txLabel.toLowerCase()} terlebih dahulu untuk melihat daftar unit
                </div>
              )}

              {form.formState.errors.unit_transaction_item_detail_ids && (
                <p className="text-sm text-red-500 font-medium mt-2">
                  {form.formState.errors.unit_transaction_item_detail_ids.message}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
