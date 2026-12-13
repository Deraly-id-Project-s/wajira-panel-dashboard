import React from 'react';
import { useRouter } from 'next/router';
import { toast } from 'sonner';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { Input } from '@/components/ui/input';
import { MoneyInput } from '@/components/ui/money-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SearchableSelect, type SearchableSelectOption } from '@/components/features/vehicle-data/SearchableSelect';
import { useDoEkspedisiDetail, useUpdateDoEkspedisi } from '@/hooks/useDoEkspedisi';
import { useOrderListTarifs } from '@/hooks/useOrderList';
import { getOrderListFormula } from '@/services/order-list.service';
import { useDrivers } from '@/hooks/useDriver';
import { useVehicleFleetLookups } from '@/hooks/useVehicleFleetLookups';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useCompany } from '@/contexts/CompanyContext';
import { getApiErrorMessage } from '@/utils/apiErrorHandler';
import { ApiValidationError } from '@/lib/api/response';
import { LoadingState } from '@/components/ui/loading-state';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { doEkspedisiEditSchema, type DoEkspedisiEditSchema } from '@/schema/do-ekspedisi.schema';
import { formatTarifRouteName } from '@/lib/tarif-route-helper';
import { ORDER_LIST_VEHICLE_OPTIONS, formatOrderCurrency } from '@/components/features/order-list/order-list.utils';
import type { OrderListVehicleType } from '@/@types/order-list.types';
import RequiredMark from '@/components/ui/required-mark';

const toApiDateTime = (value?: Date | null) => {
  if (!value) return null;
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  const hours = String(value.getHours()).padStart(2, '0');
  const minutes = String(value.getMinutes()).padStart(2, '0');
  const seconds = String(value.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
};

const mergeOptions = (base: SearchableSelectOption[], extras: SearchableSelectOption[]) => {
  const map = new Map<string, SearchableSelectOption>();
  [...extras, ...base].forEach((opt) => {
    if (opt.value) map.set(opt.value, opt);
  });
  return Array.from(map.values());
};

export default function EditDOEkspedisiFormPage() {
  const router = useRouter();
  const { slug, id } = router.query;
  const { companyId } = useCompany();

  const [vehicleSearch, setVehicleSearch] = React.useState('');
  const [driverSearch, setDriverSearch] = React.useState('');
  const debouncedVehicleSearch = useDebouncedValue(vehicleSearch, 350);
  const debouncedDriverSearch = useDebouncedValue(driverSearch, 350);

  const detailQuery = useDoEkspedisiDetail(id ? String(id) : null);
  const orderListId = detailQuery.data?.orderList?.id ?? null;

  const tarifQuery = useOrderListTarifs({
    page: 1,
    perPage: 100,
    do_orderlist_id: orderListId ?? undefined,
    order_by: 'created_at',
    order_sort: 'desc',
    enabled: Boolean(orderListId),
  });

  const fusoQuery = useVehicleFleetLookups({ page: 1, perPage: 100, search: debouncedVehicleSearch, company_id: companyId ?? '', type: 'fuso' });
  const cddQuery = useVehicleFleetLookups({ page: 1, perPage: 100, search: debouncedVehicleSearch, company_id: companyId ?? '', type: 'cdd' });
  const towingQuery = useVehicleFleetLookups({ page: 1, perPage: 100, search: debouncedVehicleSearch, company_id: companyId ?? '', type: 'towing' });
  const driverQuery = useDrivers({ page: 1, perPage: 100, search: debouncedDriverSearch, company_id: companyId ?? undefined });

  const updateMutation = useUpdateDoEkspedisi();

  const formMethods = useForm<DoEkspedisiEditSchema>({
    resolver: zodResolver(doEkspedisiEditSchema),
    defaultValues: {
      do_order_list_tarif_id: undefined,
      uj_nominal: 0,
      target_start_date: null,
      target_end_date: null,
      driver_id: undefined,
      vehicle_id: undefined,
      vehicle_type: 'fuso',
      delivery_destination: '',
    },
  });

  const { control, handleSubmit, reset, setValue, setError } = formMethods;
  const watchedVehicleType = useWatch({ control, name: 'vehicle_type' }) || 'fuso';
  const watchedVehicleId = useWatch({ control, name: 'vehicle_id' });
  const watchedUjNominal = useWatch({ control, name: 'uj_nominal' }) || 0;
  const watchedTarifId = useWatch({ control, name: 'do_order_list_tarif_id' });

  const hasUserChangedFormulaInputsRef = React.useRef(false);
  const [isLoadingFormula, setIsLoadingFormula] = React.useState(false);
  const [formulaResult, setFormulaResult] = React.useState<{
    invoice: number;
    ppn: number;
    pph: number;
    ppnInfo: { name: string; rate: number } | null;
    pphInfo: { name: string; rate: number } | null;
  } | null>(null);

  React.useEffect(() => {
    if (detailQuery.data) {
      const d = detailQuery.data;
      const olTarif = d.orderListTarif;
      const initialVehicleType = (
        olTarif?.vehicleType ||
        d.vehicle?.type ||
        d.orderList?.vehicleType ||
        'fuso'
      ).toLowerCase() as OrderListVehicleType;
      const validVehicleType: OrderListVehicleType =
        initialVehicleType === 'towing' || initialVehicleType === 'cdd' || initialVehicleType === 'fuso'
          ? initialVehicleType
          : 'fuso';

      hasUserChangedFormulaInputsRef.current = false;
      setFormulaResult(null);

      reset({
        do_order_list_tarif_id: d.doOrderListTarifId || undefined,
        uj_nominal: d.ujNominal || 0,
        target_start_date: d.targetStartDate ? new Date(d.targetStartDate) : null,
        target_end_date: d.targetEndDate ? new Date(d.targetEndDate) : null,
        driver_id: olTarif?.driverId ?? d.driverId ?? undefined,
        vehicle_id: olTarif?.vehicleId ?? d.vehicleId ?? undefined,
        vehicle_type: validVehicleType,
        delivery_destination: olTarif?.deliveryDestination ?? d.orderList?.destination ?? '',
      });
    }
  }, [detailQuery.data, reset]);

  const tarifOptions = React.useMemo(() => {
    return (tarifQuery.data?.data ?? []).map((tarif) => {
      const routeName = formatTarifRouteName(tarif.tarif, [tarif.loadingIn, tarif.loadingOut].filter(Boolean).join(' ➔ ') || '');
      const destinationText = tarif.deliveryDestination ? ` (${tarif.deliveryDestination})` : '';
      return {
        value: String(tarif.id),
        label: `[${(tarif.vehicleType || '').toUpperCase()}] ${routeName ? routeName + destinationText : tarif.deliveryDestination || '-'}`,
        subtitle: `${tarif.vehicle?.registrationNumber || 'Tanpa Kendaraan'} - ${tarif.driver?.name || 'Tanpa Driver'}`,
      };
    });
  }, [tarifQuery.data?.data]);

  const mergedTarifOptions = React.useMemo(() => {
    const currentTarif = detailQuery.data?.orderListTarif || detailQuery.data?.orderList;
    const currentTarifId = detailQuery.data?.doOrderListTarifId;
    if (!currentTarifId) return tarifOptions;

    const currentIdStr = String(currentTarifId);
    if (tarifOptions.some((opt) => opt.value === currentIdStr)) return tarifOptions;

    const currentRouteName = formatTarifRouteName(
      detailQuery.data?.orderListTarif?.tarif,
      [(currentTarif as any)?.loadingIn || (currentTarif as any)?.loading_in, (currentTarif as any)?.loadingOut || (currentTarif as any)?.loading_out]
        .filter(Boolean)
        .join(' ➔ ') || '',
    );
    const extraOption = {
      value: currentIdStr,
      label: currentRouteName || (currentTarif as any)?.deliveryDestination || `Tarif #${currentTarifId}`,
      subtitle: (currentTarif as any)?.vehicleType || '',
    };
    return [extraOption, ...tarifOptions];
  }, [detailQuery.data, tarifOptions]);

  const vehicleOptionsByType = React.useMemo<Record<OrderListVehicleType, SearchableSelectOption[]>>(() => {
    const mapList = (records: Array<{ id: number; registrationNumber: string; type: string }>) =>
      records.map((item) => ({ value: String(item.id), label: item.registrationNumber, subtitle: item.type.toUpperCase() }));

    const currentVehicle = detailQuery.data?.orderListTarif?.vehicle || detailQuery.data?.vehicle;
    const currentVehicleType = (
      detailQuery.data?.orderListTarif?.vehicleType ||
      currentVehicle?.type ||
      ''
    ).toLowerCase();
    const currentVehicleOption = currentVehicle?.id
      ? [{ value: String(currentVehicle.id), label: currentVehicle.registrationNumber || `Armada #${currentVehicle.id}`, subtitle: (currentVehicle.type || currentVehicleType).toUpperCase() }]
      : [];

    return {
      fuso: mergeOptions(mapList(fusoQuery.data?.data ?? []), currentVehicleType === 'fuso' ? currentVehicleOption : []),
      cdd: mergeOptions(mapList(cddQuery.data?.data ?? []), currentVehicleType === 'cdd' ? currentVehicleOption : []),
      towing: mergeOptions(mapList(towingQuery.data?.data ?? []), currentVehicleType === 'towing' ? currentVehicleOption : []),
    };
  }, [fusoQuery.data?.data, cddQuery.data?.data, towingQuery.data?.data, detailQuery.data]);

  const driverOptions = React.useMemo<SearchableSelectOption[]>(() => {
    const base = (driverQuery.data?.data ?? []).map((item) => ({
      value: String(item.id),
      label: item.name,
      subtitle: item.code,
    }));
    const currentDriver = detailQuery.data?.orderListTarif?.driver || detailQuery.data?.driver;
    const extra = currentDriver?.id
      ? [{ value: String(currentDriver.id), label: currentDriver.name || `Driver #${currentDriver.id}`, subtitle: currentDriver.code }]
      : [];
    return mergeOptions(base, extra);
  }, [driverQuery.data?.data, detailQuery.data]);

  const activeTarifRecord = React.useMemo(
    () => (tarifQuery.data?.data ?? []).find((t) => Number(t.id) === Number(watchedTarifId)),
    [tarifQuery.data?.data, watchedTarifId],
  );

  const formulaTarifIds = React.useMemo(() => {
    const selectedMasterTarifId = Number(
      activeTarifRecord?.tarifId ??
      detailQuery.data?.orderListTarif?.tarifId ??
      detailQuery.data?.orderListTarif?.tarif?.id ??
      0,
    );
    if (selectedMasterTarifId > 0) {
      return [selectedMasterTarifId];
    }
    return (detailQuery.data?.orderList?.tarifs ?? [])
      .map((item) => Number((item as { tarifId?: number; tarif?: { id?: number } }).tarifId ?? (item as { tarif?: { id?: number } }).tarif?.id ?? item.id))
      .filter((id) => !Number.isNaN(id) && id > 0);
  }, [activeTarifRecord, detailQuery.data]);

  const baseInvoice = React.useMemo(() => {
    const ol = detailQuery.data?.orderList;
    const tarifData = activeTarifRecord?.tarif || detailQuery.data?.orderListTarif?.tarif;
    let invoice = Number(ol?.billInvoice ?? 0);
    if (watchedVehicleType === 'towing' && ol?.invTowing != null) {
      invoice = Number(ol.invTowing);
    } else if (watchedVehicleType === 'cdd' && (ol?.invCdd != null || (tarifData as any)?.invCdd != null || tarifData?.inv_cdd != null)) {
      invoice = Number(ol?.invCdd ?? (tarifData as any)?.invCdd ?? tarifData?.inv_cdd ?? invoice);
    } else if (watchedVehicleType === 'fuso' && (ol?.invFuso != null || (tarifData as any)?.invFuso != null || tarifData?.inv_fuso != null)) {
      invoice = Number(ol?.invFuso ?? (tarifData as any)?.invFuso ?? tarifData?.inv_fuso ?? invoice);
    }
    return invoice;
  }, [detailQuery.data, activeTarifRecord, watchedVehicleType]);

  React.useEffect(() => {
    if (!hasUserChangedFormulaInputsRef.current || !watchedVehicleType || formulaTarifIds.length === 0) {
      return;
    }

    let cancelled = false;

    const fetchFormula = async () => {
      setIsLoadingFormula(true);
      try {
        const formula = await getOrderListFormula({
          vehicle_type: watchedVehicleType,
          tarif_ids: formulaTarifIds,
          bill_invoice: Number(baseInvoice || 0),
        });
        if (cancelled) return;

        setValue('uj_nominal', Number(formula.uj_driver ?? 0), { shouldDirty: true, shouldValidate: true });
        setFormulaResult({
          invoice: Number(formula.bill_invoice ?? baseInvoice ?? 0),
          ppn: Number(formula.ppn?.value ?? 0),
          pph: Number(formula.pph?.value ?? 0),
          ppnInfo: formula.ppn ? { name: formula.ppn.name, rate: formula.ppn.rate } : null,
          pphInfo: formula.pph ? { name: formula.pph.name, rate: formula.pph.rate } : null,
        });
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to fetch formula:', error);
          toast.error('Gagal menghitung ulang formula biaya ekspedisi.');
        }
      } finally {
        if (!cancelled) {
          setIsLoadingFormula(false);
        }
      }
    };

    fetchFormula();

    return () => {
      cancelled = true;
    };
  }, [watchedVehicleType, formulaTarifIds, baseInvoice, setValue]);

  const costSummary = React.useMemo(() => {
    const ol = detailQuery.data?.orderList;
    return {
      ujDriver: Number(watchedUjNominal || 0),
      invoice: formulaResult ? formulaResult.invoice : baseInvoice,
      ppn: formulaResult ? formulaResult.ppn : Number(ol?.ppn ?? 0),
      pph: formulaResult ? formulaResult.pph : Number(ol?.pph ?? 0),
      ppnInfo: formulaResult?.ppnInfo ?? null,
      pphInfo: formulaResult?.pphInfo ?? null,
    };
  }, [detailQuery.data, formulaResult, baseInvoice, watchedUjNominal]);

  const handleVehicleTypeChange = (nextType: OrderListVehicleType) => {
    hasUserChangedFormulaInputsRef.current = true;
    setValue('vehicle_type', nextType, { shouldDirty: true, shouldValidate: true });
    const validIds = new Set(vehicleOptionsByType[nextType].map((opt) => opt.value));
    if (watchedVehicleId && !validIds.has(String(watchedVehicleId))) {
      setValue('vehicle_id', undefined as any, { shouldDirty: true });
    }
  };

  const handleSave = async (values: DoEkspedisiEditSchema) => {
    if (!id || !slug) return;

    try {
      await updateMutation.mutateAsync({
        id: String(id),
        payload: {
          do_order_list_tarif_id: Number(values.do_order_list_tarif_id),
          uj_nominal: Number(values.uj_nominal),
          target_start_date: toApiDateTime(values.target_start_date),
          target_end_date: toApiDateTime(values.target_end_date),
          tarif_id: activeTarifRecord?.tarifId ?? detailQuery.data?.orderListTarif?.tarifId ?? undefined,
          driver_id: Number(values.driver_id),
          vehicle_id: Number(values.vehicle_id),
          vehicle_type: values.vehicle_type,
          delivery_destination: values.delivery_destination?.trim() || null,
        },
      });

      toast.success('Data DO Ekspedisi berhasil diperbarui');
      router.push(`/dashboard/${slug}/do-ekspedisi`);
    } catch (error: any) {
      if (error instanceof ApiValidationError && error.fieldErrors?.driver_id?.length) {
        setError('driver_id', { type: 'server', message: error.fieldErrors.driver_id[0] });
      }
      toast.error(getApiErrorMessage(error));
    }
  };

  if (!router.isReady || detailQuery.isLoading || tarifQuery.isLoading) {
    return (
      <DashboardLayout>
        <LoadingState variant="page" />
      </DashboardLayout>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <DashboardLayout>
        <div className="flex h-64 items-center justify-center text-red-500">
          Gagal memuat detail DO Ekspedisi
        </div>
      </DashboardLayout>
    );
  }

  if (detailQuery.data.status !== 'draft') {
    return (
      <DashboardLayout>
        <div className="space-y-4 p-6">
          <div className="rounded-md border border-amber-200 bg-amber-50 p-6 text-center">
            <p className="mb-4 text-amber-800 font-medium">
              DO Ekspedisi ini tidak dapat diedit karena sudah diserahkan ke driver atau statusnya bukan draft.
            </p>
            <Button
              type="button"
              onClick={() => router.push(`/dashboard/${slug}/do-ekspedisi`)}
            >
              Kembali ke Daftar DO Ekspedisi
            </Button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: 'DO Ekspedisi', onClick: () => router.push(`/dashboard/${slug}/do-ekspedisi`) },
            { label: 'Edit DO Ekspedisi' },
          ]}
          title="Edit DO Ekspedisi"
          subtitle={`Ubah rincian pengiriman untuk kode DO: ${detailQuery.data.doCode}`}
          onBack={() => router.push(`/dashboard/${slug}/do-ekspedisi`)}
        />

        <div className="rounded-md border border-slate-200 bg-white p-5 md:p-8 shadow-sm">
          <Form {...formMethods}>
            <form onSubmit={handleSubmit(handleSave)} className="space-y-8">
              {/* Section 1: Form Utama DO Ekspedisi */}
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-semibold text-foreground tracking-tight">Informasi Pengiriman DO</h2>
                  <p className="text-sm text-gray-500 mt-1">Ubah rute order list, nominal uang jalan driver, serta target jadwal pengiriman</p>
                  <div className="mt-4 h-px bg-muted/60" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={control}
                    name="do_order_list_tarif_id"
                    render={({ field }) => (
                      <FormItem className="flex flex-col relative pb-5">
                        <FormLabel className="text-sm font-medium">Rute / Tarif Order List<RequiredMark /></FormLabel>
                        <FormControl>
                          <SearchableSelect
                            value={field.value ? String(field.value) : ''}
                            onChange={(val) => {
                              hasUserChangedFormulaInputsRef.current = true;
                              field.onChange(val ? Number(val) : undefined);
                            }}
                            options={mergedTarifOptions}
                            placeholder="Pilih rute ekspedisi"
                            searchPlaceholder="Cari rute..."
                            className="bg-transparent"
                          />
                        </FormControl>
                        <FormMessage className="absolute bottom-0 text-[11px] leading-none text-red-500" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={control}
                    name="uj_nominal"
                    render={({ field }) => (
                      <FormItem className="flex flex-col relative pb-5">
                        <FormLabel className="text-sm font-medium">Uang Jalan Nominal<RequiredMark /></FormLabel>
                        <FormControl>
                          <MoneyInput
                            value={field.value}
                            onChangeValue={field.onChange}
                            placeholder="Nominal uang jalan"
                            className="bg-transparent"
                          />
                        </FormControl>
                        <FormMessage className="absolute bottom-0 text-[11px] leading-none text-red-500" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={control}
                    name="target_start_date"
                    render={({ field }) => (
                      <FormItem className="flex flex-col relative pb-5">
                        <FormLabel className="text-sm font-medium">Target Mulai</FormLabel>
                        <FormControl>
                          <DateTimePicker
                            value={field.value || undefined}
                            onChange={field.onChange}
                            placeholder="Pilih tanggal & waktu mulai"
                            className="bg-transparent"
                          />
                        </FormControl>
                        <FormMessage className="absolute bottom-0 text-[11px] leading-none text-red-500" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={control}
                    name="target_end_date"
                    render={({ field }) => (
                      <FormItem className="flex flex-col relative pb-5">
                        <FormLabel className="text-sm font-medium">Target Selesai</FormLabel>
                        <FormControl>
                          <DateTimePicker
                            value={field.value || undefined}
                            onChange={field.onChange}
                            placeholder="Pilih tanggal & waktu selesai"
                            className="bg-transparent"
                          />
                        </FormControl>
                        <FormMessage className="absolute bottom-0 text-[11px] leading-none text-red-500" />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* Section 2: Tarif Order List (Driver, Armada, Tipe Kendaraan, Tujuan) */}
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-semibold text-foreground tracking-tight">Tarif Order List</h2>
                  <p className="text-sm text-gray-500 mt-1">Ubah driver, armada/kendaraan, tipe kendaraan, serta tujuan pengiriman</p>
                  <div className="mt-4 h-px bg-muted/60" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <FormField
                    control={control}
                    name="driver_id"
                    render={({ field }) => (
                      <FormItem className="flex flex-col min-w-0 relative pb-5">
                        <FormLabel className="text-sm font-medium">Pilih Driver<RequiredMark /></FormLabel>
                        <FormControl>
                          <SearchableSelect
                            value={field.value ? String(field.value) : ''}
                            onChange={(val) => field.onChange(val ? Number(val) : undefined)}
                            options={driverOptions}
                            placeholder="Pilih driver"
                            searchPlaceholder="Cari driver..."
                            loading={driverQuery.isLoading}
                            onSearchChange={setDriverSearch}
                          />
                        </FormControl>
                        <FormMessage className="absolute bottom-0 text-[11px] leading-none text-red-500" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={control}
                    name="vehicle_id"
                    render={({ field }) => (
                      <FormItem className="flex flex-col min-w-0 relative pb-5">
                        <FormLabel className="text-sm font-medium">Pilih Armada<RequiredMark /></FormLabel>
                        <FormControl>
                          <SearchableSelect
                            value={field.value ? String(field.value) : ''}
                            onChange={(val) => field.onChange(val ? Number(val) : undefined)}
                            options={vehicleOptionsByType[watchedVehicleType]}
                            placeholder="Pilih armada / kendaraan"
                            searchPlaceholder="Cari nomor polisi..."
                            loading={fusoQuery.isLoading || cddQuery.isLoading || towingQuery.isLoading}
                            onSearchChange={setVehicleSearch}
                          />
                        </FormControl>
                        <FormMessage className="absolute bottom-0 text-[11px] leading-none text-red-500" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={control}
                    name="vehicle_type"
                    render={({ field }) => (
                      <FormItem className="flex flex-col relative pb-5">
                        <FormLabel className="text-sm font-medium">Pilih Tipe Kendaraan<RequiredMark /></FormLabel>
                        <FormControl>
                          <Select
                            value={field.value}
                            onValueChange={(value: OrderListVehicleType) => handleVehicleTypeChange(value)}
                          >
                            <SelectTrigger className="bg-transparent">
                              <SelectValue placeholder="Pilih tipe kendaraan" />
                            </SelectTrigger>
                            <SelectContent>
                              {ORDER_LIST_VEHICLE_OPTIONS.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormMessage className="absolute bottom-0 text-[11px] leading-none text-red-500" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={control}
                    name="delivery_destination"
                    render={({ field }) => (
                      <FormItem className="relative pb-5">
                        <FormLabel className="text-sm font-medium">Tujuan Kirim</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Contoh: Surabaya"
                            className="bg-transparent"
                            {...field}
                            value={field.value ?? ''}
                          />
                        </FormControl>
                        <FormMessage className="absolute bottom-0 text-[11px] leading-none text-red-500" />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* Section 3: Informasi Biaya (Referensi OrderListForm) */}
              <div className="space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-foreground tracking-tight">Informasi Biaya</h2>
                    <p className="text-sm text-gray-500 mt-1">Uang jalan driver, tagihan invoice ekspedisi, dan perhitungan PPN/PPh</p>
                  </div>
                  {isLoadingFormula && (
                    <span className="text-xs text-muted-foreground animate-pulse mt-1">
                      Menghitung ulang formula...
                    </span>
                  )}
                </div>
                <div className="my-4 h-px bg-muted/60" />

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <FormItem className="relative pb-5">
                    <FormLabel className="text-sm font-medium">Uang Jalan Driver</FormLabel>
                    <FormControl>
                      <MoneyInput
                        value={costSummary.ujDriver}
                        onChangeValue={() => undefined}
                        disabled
                        className="bg-slate-50 border-slate-200 cursor-not-allowed"
                      />
                    </FormControl>
                  </FormItem>

                  <FormItem className="relative pb-5">
                    <FormLabel className="text-sm font-medium">Invoice Ekspedisi</FormLabel>
                    <FormControl>
                      <MoneyInput
                        value={costSummary.invoice}
                        onChangeValue={() => undefined}
                        disabled
                        className="bg-slate-50 border-slate-200 cursor-not-allowed"
                      />
                    </FormControl>
                  </FormItem>

                  <FormItem className="relative pb-5">
                    <FormLabel className="text-sm font-medium">
                      {costSummary.ppnInfo ? `PPN (${costSummary.ppnInfo.rate}%)` : 'PPN'}
                    </FormLabel>
                    <FormControl>
                      <MoneyInput
                        value={costSummary.ppn}
                        onChangeValue={() => undefined}
                        disabled
                        className="bg-slate-50 border-slate-200 cursor-not-allowed"
                      />
                    </FormControl>
                  </FormItem>

                  <FormItem className="relative pb-5">
                    <FormLabel className="text-sm font-medium">
                      {costSummary.pphInfo ? `PPh (${costSummary.pphInfo.rate}%)` : 'PPh'}
                    </FormLabel>
                    <FormControl>
                      <MoneyInput
                        value={costSummary.pph}
                        onChangeValue={() => undefined}
                        disabled
                        className="bg-slate-50 border-slate-200 cursor-not-allowed"
                      />
                    </FormControl>
                  </FormItem>
                </div>

                <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/50 p-4 text-sm text-slate-600 font-medium">
                  Ringkasan biaya: UJ Driver {formatOrderCurrency(costSummary.ujDriver)} • Invoice {formatOrderCurrency(costSummary.invoice)} • PPN {formatOrderCurrency(costSummary.ppn)} • PPh {formatOrderCurrency(costSummary.pph)}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  className="min-w-[120px]"
                  onClick={() => router.push(`/dashboard/${slug}/do-ekspedisi`)}
                  disabled={updateMutation.isPending}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  className="min-w-[120px]"
                  disabled={updateMutation.isPending}
                  loading={updateMutation.isPending}
                >
                  {updateMutation.isPending ? 'Menyimpan...' : 'Simpan'}
                </Button>
              </div>
            </form>
          </Form>
        </div>
      </div>
    </DashboardLayout>
  );
}
