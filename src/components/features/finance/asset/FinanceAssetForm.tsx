import React, { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Calculator, Loader2, Save, WalletCards } from 'lucide-react';
import type { FinanceAsset, FinanceAssetPayload } from '@/@types/finance-asset.types';
import { useAssets } from '@/hooks/useAsset';
import { useCompany } from '@/contexts/CompanyContext';
import { useFinanceAssetFormula } from '@/hooks/useFinanceAsset';
import { applyApiFormErrors } from '@/utils/apiErrorHandler';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { InputDate } from '@/components/ui/input-date';
import { MoneyInput } from '@/components/ui/money-input';
import RequiredMark from '@/components/ui/required-mark';
import { SearchableSelect, type SearchableSelectOption } from '@/components/ui/searchable-select';
import { Textarea } from '@/components/ui/textarea';

const financeAssetSchema = z.object({
  asset_id: z.number().min(1, 'Master aset wajib dipilih'),
  serial_number: z.string().optional(),
  purchase_date: z.string().min(1, 'Tanggal perolehan wajib diisi'),
  price: z.number().min(1, 'Harga perolehan wajib lebih dari 0'),
  economic_age: z.number().min(1, 'Umur ekonomis minimal 1 tahun'),
  monthly_depreciation: z.number().min(0, 'Penyusutan perbulan tidak boleh negatif'),
  description: z.string().optional(),
});

type FinanceAssetFormValues = z.infer<typeof financeAssetSchema>;

export interface FinanceAssetFormProps {
  mode?: 'create' | 'edit';
  initialData?: FinanceAsset | null;
  onSave: (data: FinanceAssetPayload) => void | Promise<void>;
  onCancel: () => void;
  isSaving?: boolean;
}

function normalizeDateString(date?: string | null): string {
  if (!date) return '';
  return date.split('T')[0].split(' ')[0] || '';
}

export function FinanceAssetForm({
  mode = 'create',
  initialData,
  onSave,
  onCancel,
  isSaving = false,
}: FinanceAssetFormProps) {
  const { companyId } = useCompany();
  const [assetSearch, setAssetSearch] = useState('');

  const { data: assetsData, isLoading: isLoadingAssets } = useAssets(companyId, {
    perPage: 100,
    search: assetSearch || undefined,
  });
  const assetsList = useMemo(() => assetsData?.data || [], [assetsData]);

  const form = useForm<FinanceAssetFormValues>({
    resolver: zodResolver(financeAssetSchema),
    defaultValues: {
      asset_id: initialData?.asset_id || 0,
      serial_number: initialData?.serial_number || '',
      purchase_date: normalizeDateString(initialData?.purchase_date),
      price: Number(initialData?.price) || 0,
      economic_age: Number(initialData?.economic_age) || 0,
      monthly_depreciation: Number(initialData?.monthly_depreciation ?? initialData?.depreciation) || 0,
      description: initialData?.description || '',
    },
  });

  useEffect(() => {
    if (!initialData) return;
    form.reset({
      asset_id: initialData.asset_id || 0,
      serial_number: initialData.serial_number || '',
      purchase_date: normalizeDateString(initialData.purchase_date),
      price: Number(initialData.price) || 0,
      economic_age: Number(initialData.economic_age) || 0,
      monthly_depreciation: Number(initialData.monthly_depreciation ?? initialData.depreciation) || 0,
      description: initialData.description || '',
    });
  }, [initialData, form]);

  const assetOptions = useMemo<SearchableSelectOption[]>(() => {
    const options: SearchableSelectOption[] = assetsList.map((asset) => ({
      value: String(asset.id),
      label: `${asset.code ? `${asset.code} - ` : ''}${asset.name}`,
      subtitle: asset.type ? String(asset.type) : undefined,
    }));

    if (initialData?.asset && !options.some((opt) => opt.value === String(initialData.asset_id))) {
      options.unshift({
        value: String(initialData.asset_id),
        label: `${initialData.asset.code ? `${initialData.asset.code} - ` : ''}${initialData.asset.name}`,
        subtitle: initialData.asset.type ? String(initialData.asset.type) : undefined,
      });
    }

    return options;
  }, [assetsList, initialData]);

  const watchedAssetId = form.watch('asset_id');
  const watchedPurchaseDate = form.watch('purchase_date');
  const watchedPrice = form.watch('price');
  const watchedEconomicAge = form.watch('economic_age');
  const watchedMonthlyDepreciation = form.watch('monthly_depreciation');

  const { data: formulaData } = useFinanceAssetFormula({
    asset_id: watchedAssetId,
    purchase_date: watchedPurchaseDate,
    price: watchedPrice,
    economic_age: watchedEconomicAge,
  });

  const priceNum = Number(watchedPrice) || 0;
  const economicAgeNum = Number(watchedEconomicAge) || 0;
  const monthlyDepreciationNum = Number(watchedMonthlyDepreciation) || 0;

  const ageMonths = formulaData?.age ?? (economicAgeNum > 0 ? economicAgeNum * 12 : initialData?.age ?? 0);
  const monthsUsed = formulaData?.months_used ?? initialData?.months_used ?? 0;
  const accumulatedDepreciation = monthlyDepreciationNum * monthsUsed;
  const bookValue = Math.max(0, priceNum - accumulatedDepreciation);
  const currentStatus = formulaData?.status || initialData?.status || 'AKTIF';

  const handleSubmit = async (values: FinanceAssetFormValues) => {
    const payload: FinanceAssetPayload = {
      asset_id: Number(values.asset_id),
      serial_number: values.serial_number?.trim() || '',
      purchase_date: values.purchase_date,
      price: Number(values.price),
      economic_age: Number(values.economic_age),
      depreciation: Number(values.monthly_depreciation),
      monthly_depreciation: Number(values.monthly_depreciation),
      accumulated_depreciation: accumulatedDepreciation,
      book_value: bookValue,
      final_value: bookValue,
      status: currentStatus,
      description: values.description?.trim() || '',
    };

    try {
      await onSave(payload);
    } catch (error) {
      toast.error(
        applyApiFormErrors(error, form.setError, {
          knownFields: Object.keys(form.getValues()),
        }),
      );
    }
  };

  const isEdit = mode === 'edit';

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        <CollapsibleBox
          title="Informasi Aset & Perolehan"
          description="Pilih master aset dan lengkapi informasi perolehan aset."
          icon={WalletCards}
          defaultExpanded
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <FormField
              control={form.control}
              name="asset_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Master Aset <RequiredMark />
                  </FormLabel>
                  <FormControl>
                    <SearchableSelect
                      value={field.value ? String(field.value) : ''}
                      onChange={(val) => field.onChange(val ? Number(val) : 0)}
                      options={assetOptions}
                      placeholder="Pilih master aset..."
                      searchPlaceholder="Cari nama atau kode aset..."
                      loading={isLoadingAssets}
                      disabled={isEdit || isSaving}
                      onSearchChange={setAssetSearch}
                      allowClear={!isEdit}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="serial_number"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nomor Seri</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ''}
                      placeholder="Masukkan nomor seri aset (opsional)"
                      disabled={isSaving}
                      className="h-11 border-slate-200 bg-white shadow-sm"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="purchase_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Tanggal Perolehan <RequiredMark />
                  </FormLabel>
                  <FormControl>
                    <InputDate
                      value={field.value}
                      onChange={field.onChange}
                      disabled={isSaving}
                      placeholder="Pilih tanggal perolehan"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="price"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Harga Perolehan <RequiredMark />
                  </FormLabel>
                  <FormControl>
                    <MoneyInput
                      id="price"
                      value={field.value}
                      onChangeValue={(val) => field.onChange(val ?? 0)}
                      placeholder="Rp 0"
                      disabled={isSaving}
                      className="h-11 border-slate-200 bg-white shadow-sm"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="economic_age"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Umur Ekonomis (Tahun) <RequiredMark />
                  </FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        id="economic_age"
                        type="number"
                        min={1}
                        value={field.value || ''}
                        onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : 0)}
                        placeholder="0"
                        disabled={isSaving}
                        className="h-11 border-slate-200 bg-white pr-16 shadow-sm"
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                        Tahun
                      </span>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>Keterangan</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      value={field.value ?? ''}
                      rows={3}
                      placeholder="Tambahkan catatan atau keterangan aset (opsional)"
                      disabled={isSaving}
                      className="border-slate-200 bg-white shadow-sm"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </CollapsibleBox>

        <CollapsibleBox
          title="Penyusutan & Nilai Buku"
          description="Atur nilai penyusutan perbulan secara manual serta lihat ringkasan nilai buku aset."
          icon={Calculator}
          defaultExpanded
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <FormField
              control={form.control}
              name="monthly_depreciation"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Penyusutan Perbulan <RequiredMark />
                  </FormLabel>
                  <FormControl>
                    <MoneyInput
                      id="monthly_depreciation"
                      value={field.value}
                      onChangeValue={(val) => field.onChange(val ?? 0)}
                      placeholder="Rp 0"
                      disabled={isSaving}
                      className="h-11 border-slate-200 bg-white shadow-sm"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <FormLabel>Status</FormLabel>
              <div className="flex h-11 items-center rounded-md border border-slate-200 bg-slate-50 px-3 shadow-sm">
                <Badge
                  variant="outline"
                  className={
                    currentStatus.toUpperCase() === 'AKTIF'
                      ? 'border-emerald-200 bg-emerald-50 font-semibold text-emerald-700'
                      : 'border-slate-200 bg-slate-100 font-semibold text-slate-700'
                  }
                >
                  {currentStatus}
                </Badge>
              </div>
            </div>

            <div className="space-y-2">
              <FormLabel htmlFor="age">Umur Aset</FormLabel>
              <div className="relative">
                <Input
                  id="age"
                  type="number"
                  readOnly
                  disabled
                  value={ageMonths || 0}
                  className="h-11 cursor-not-allowed border-slate-200 bg-slate-50 pr-16 text-sm text-slate-600 shadow-sm"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                  Bulan
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <FormLabel htmlFor="months_used">Bulan Terpakai</FormLabel>
              <div className="relative">
                <Input
                  id="months_used"
                  type="number"
                  readOnly
                  disabled
                  value={monthsUsed || 0}
                  className="h-11 cursor-not-allowed border-slate-200 bg-slate-50 pr-16 text-sm text-slate-600 shadow-sm"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                  Bulan
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <FormLabel htmlFor="accumulated_depreciation">Akumulasi Penyusutan</FormLabel>
              <MoneyInput
                id="accumulated_depreciation"
                value={accumulatedDepreciation}
                readOnly
                disabled
                onChangeValue={() => {}}
                placeholder="Rp 0"
                className="h-11 cursor-not-allowed border-slate-200 bg-slate-50 text-sm text-slate-600 shadow-sm"
              />
            </div>

            <div className="space-y-2">
              <FormLabel htmlFor="book_value">Nilai Buku</FormLabel>
              <MoneyInput
                id="book_value"
                value={bookValue}
                readOnly
                disabled
                onChangeValue={() => {}}
                placeholder="Rp 0"
                className="h-11 cursor-not-allowed border-slate-200 bg-slate-50 text-sm text-slate-600 shadow-sm"
              />
            </div>
          </div>
        </CollapsibleBox>

        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="h-11 min-w-[120px] rounded-md border-slate-200 bg-white px-8 text-slate-600 hover:bg-slate-50 hover:text-slate-800"
            onClick={onCancel}
            disabled={isSaving}
          >
            Batal
          </Button>
          <Button
            type="submit"
            className="flex h-11 min-w-[140px] items-center gap-2 rounded-md px-8 btn-primary!"
            disabled={isSaving}
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>Simpan</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
