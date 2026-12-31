import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { Plus, Save, Trash2 } from 'lucide-react';
import { useRouter } from 'next/router';
import { PageHeader } from '@/components/ui/page-header';
import RequiredMark from '@/components/ui/required-mark';
import type { OrderList, OrderListVehicleType } from '@/@types/order-list.types';
import type { Tarif } from '@/@types/tarif.types';
import { SearchableSelect, type SearchableSelectOption } from '@/components/features/vehicle-data/SearchableSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { MoneyInput } from '@/components/ui/money-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { orderListFormSchema, type OrderListFormSchema } from '@/schemas/order-list.schema';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  ORDER_LIST_VEHICLE_OPTIONS,
  formatOrderCurrency,
} from './order-list.utils';
import { getOrderListFormula } from '@/services/order-list.service';
import { formatTarifRouteName } from '@/lib/tarif-route-helper';
import { SelectAdd } from '@/components/ui/select-add';
import { CustomerFormModal } from '@/components/features/customer/CustomerFormModal';
import { TarifFormModal } from '@/components/features/tarif/TarifFormModal';
import { DriverFormModal } from '@/components/features/driver/DriverFormModal';
import { ArmadaFormModal } from '@/components/features/armada/ArmadaFormModal';
import { useCreateCustomer } from '@/hooks/useCustomer';
import { useCreateTarif } from '@/hooks/useTarif';
import { useCreateDriver } from '@/hooks/useDriver';
import { useCreateArmada } from '@/hooks/useArmada';
import { customerSchema, type CustomerFormValues } from '@/scheme/customer.schema';
import type { TarifPayload } from '@/@types/tarif.types';
import type { DriverPayload } from '@/@types/driver.types';
import type { ArmadaPayload } from '@/@types/armada.types';
import { useAuthMe } from '@/features/auth/hooks/use-auth-me';
import { useCompany } from '@/contexts/CompanyContext';
import { applyApiFormErrors } from '@/utils/apiErrorHandler';

export interface OrderListFormItemValue {
  localId: string;
  id?: number;
  customerId: string;
  tarifId: string;
  vehicleType: OrderListVehicleType;
  vehicleId: string;
  driverId: string;
  loadingIn: string;
  loadingOut: string;
  deliveryDestination: string;
  cargoItems: OrderListFormCargoItemValue[];
  driverFee: number;
  expeditionInvoice: number;
}

export interface OrderListFormCargoItemValue {
  localId: string;
  id?: number;
  loadContent: string;
  qty: number;
}

export interface OrderListFormValues extends OrderListFormSchema { }

interface OrderListFormProps {
  mode: 'create' | 'edit';
  initialData?: OrderList | null;
  customerOptions: SearchableSelectOption[];
  tarifOptions: SearchableSelectOption[];
  tarifRecords: Tarif[];
  vehicleOptions: Record<OrderListVehicleType, SearchableSelectOption[]>;
  driverOptions: SearchableSelectOption[];
  customerLoading?: boolean;
  tarifLoading?: boolean;
  vehicleLoading?: boolean;
  driverLoading?: boolean;
  onCustomerSearch: (value: string) => void;
  onTarifSearch: (value: string) => void;
  onVehicleSearch: (value: string) => void;
  onDriverSearch: (value: string) => void;
  onSubmit: (values: OrderListFormValues) => void | Promise<void>;
  onCancel: () => void;
  isSubmitting?: boolean;
}

const createItemId = () => Math.random().toString(36).slice(2, 11);

const createCargoItem = (overrides?: Partial<OrderListFormCargoItemValue>): OrderListFormCargoItemValue => ({
  localId: createItemId(),
  id: overrides?.id,
  loadContent: overrides?.loadContent ?? '',
  qty: Number(overrides?.qty ?? 1),
});

const getVehicleFee = (tarif: Tarif | undefined, vehicleType: OrderListVehicleType) => {
  if (!tarif) return { driverFee: 0, invoice: 0 };
  if (vehicleType === 'towing') {
    return {
      driverFee: Number(tarif.ujTowing ?? 0),
      invoice: 0,
    };
  }
  if (vehicleType === 'cdd') {
    return {
      driverFee: Number(tarif.ujCdd ?? 0),
      invoice: Number(tarif.invCdd ?? 0),
    };
  }
  return {
    driverFee: Number(tarif.ujFuso ?? 0),
    invoice: Number(tarif.invFuso ?? 0),
  };
};

const toItemDefaults = (order?: OrderList | null): OrderListFormItemValue[] => {
  if (!order?.tarifs?.length) {
    return [
      {
        localId: createItemId(),
        customerId: '',
        tarifId: '',
        vehicleType: 'fuso',
        vehicleId: '',
        driverId: '',
        loadingIn: '',
        loadingOut: '',
        deliveryDestination: '',
        cargoItems: [createCargoItem()],
        driverFee: 0,
        expeditionInvoice: 0,
      },
    ];
  }

  return order.tarifs.map((item) => ({
    localId: createItemId(),
    id: item.id,
    customerId: item.customerId ? String(item.customerId) : order.customerId ? String(order.customerId) : '',
    tarifId: item.tarifId ? String(item.tarifId) : item.tarif?.id ? String(item.tarif.id) : '',
    vehicleType: item.vehicleType ?? 'fuso',
    vehicleId: item.vehicleId ? String(item.vehicleId) : '',
    driverId: item.driverId ? String(item.driverId) : '',
    loadingIn: item.loadingIn ?? '',
    loadingOut: item.loadingOut ?? '',
    deliveryDestination: item.deliveryDestination ?? '',
    cargoItems:
      item.tarifItems?.length
        ? item.tarifItems.map((tarifItem) =>
          createCargoItem({
            id: tarifItem.id,
            loadContent: tarifItem.loadContent,
            qty: Number(tarifItem.qty ?? 0),
          }),
        )
        : [
          createCargoItem({
            loadContent: item.loadContent ?? '',
            qty: Number(item.qty ?? 0),
          }),
        ],
    driverFee: Number(item.driverFee ?? 0),
    expeditionInvoice: Number(item.expeditionInvoice ?? order.billInvoice ?? 0),
  }));
};

const mergeSelectOptions = (options: SearchableSelectOption[], extras: SearchableSelectOption[]) => {
  const map = new Map<string, SearchableSelectOption>();
  [...extras, ...options].forEach((option) => {
    if (option.value) {
      map.set(option.value, option);
    }
  });
  return Array.from(map.values());
};

export function OrderListForm({
  mode,
  initialData,
  customerOptions,
  tarifOptions,
  tarifRecords,
  vehicleOptions,
  driverOptions,
  customerLoading = false,
  tarifLoading = false,
  vehicleLoading = false,
  driverLoading = false,
  onCustomerSearch,
  onTarifSearch,
  onVehicleSearch,
  onDriverSearch,
  onSubmit,
  onCancel,
  isSubmitting = false,
}: OrderListFormProps) {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';

  const { companyId } = useCompany();
  const { data: profile } = useAuthMe();
  const createCustomerMutation = useCreateCustomer();
  const createTarifMutation = useCreateTarif();
  const createDriverMutation = useCreateDriver();
  const createArmadaMutation = useCreateArmada();

  const [localCustomers, setLocalCustomers] = React.useState<any[]>([]);
  const [isCreateCustomerOpen, setIsCreateCustomerOpen] = React.useState(false);
  const [activeCustomerIndex, setActiveCustomerIndex] = React.useState<number | null>(null);

  const [localTarifRecords, setLocalTarifRecords] = React.useState<Tarif[]>([]);
  const [isCreateTarifOpen, setIsCreateTarifOpen] = React.useState(false);
  const [activeTarifIndex, setActiveTarifIndex] = React.useState<number | null>(null);

  const [localDrivers, setLocalDrivers] = React.useState<any[]>([]);
  const [isCreateDriverOpen, setIsCreateDriverOpen] = React.useState(false);
  const [activeDriverIndex, setActiveDriverIndex] = React.useState<number | null>(null);

  const [localArmadas, setLocalArmadas] = React.useState<any[]>([]);
  const [isCreateArmadaOpen, setIsCreateArmadaOpen] = React.useState(false);
  const [activeVehicleIndex, setActiveVehicleIndex] = React.useState<number | null>(null);

  const customerForm = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: '',
      address: '',
      npwp: '',
      pic: '',
      phone: '',
      map_link: '',
    },
  });

  const handleCreateCustomerSubmit = async (values: CustomerFormValues) => {
    if (!companyId) {
      toast.error('Company ID tidak ditemukan');
      return;
    }
    const userId = profile?.data?.id;
    if (!userId) {
      toast.error('User belum dimuat, silakan coba lagi');
      return;
    }

    try {
      const created = await createCustomerMutation.mutateAsync({
        ...values,
        npwp: values.npwp ?? undefined,
        companyId: Number(companyId),
        userId: Number(userId),
      });

      toast.success('Customer berhasil ditambahkan');
      setLocalCustomers((prev) => [...prev, created]);
      if (activeCustomerIndex !== null) {
        setValue(`items.${activeCustomerIndex}.customerId`, String(created.id), { shouldValidate: true, shouldDirty: true });
      }
      setIsCreateCustomerOpen(false);
      setActiveCustomerIndex(null);
      customerForm.reset({
        name: '',
        address: '',
        npwp: '',
        pic: '',
        phone: '',
        map_link: '',
      });
    } catch (error: any) {
      toast.error(
        applyApiFormErrors(error, customerForm.setError, {
          knownFields: Object.keys(customerForm.getValues()),
        }) || 'Gagal menambahkan customer baru',
      );
    }
  };

  const handleCreateTarifSubmit = async (data: TarifPayload) => {
    try {
      const created = await createTarifMutation.mutateAsync(data);
      toast.success('Data tarif berhasil ditambahkan');
      if (created?.id) {
        setLocalTarifRecords((prev) => [...prev, created]);
        if (activeTarifIndex !== null) {
          handleTarifChange(activeTarifIndex, String(created.id), created);
        }
      }
      setIsCreateTarifOpen(false);
    } catch (error: any) {
      toast.error(applyApiFormErrors(error, form.setError, { knownFields: Object.keys(form.getValues()) }) || 'Gagal menambahkan data tarif');
    }
  };

  const handleCreateDriverSubmit = async (data: DriverPayload) => {
    if (!companyId) {
      toast.error('Company ID tidak ditemukan');
      return;
    }
    const userId = profile?.data?.id;

    try {
      const created = await createDriverMutation.mutateAsync({
        ...data,
        company_id: companyId,
        user_id: userId,
      });
      toast.success('Data driver berhasil ditambahkan');
      if (created?.id) {
        setLocalDrivers((prev) => [...prev, created]);
        if (activeDriverIndex !== null) {
          setValue(`items.${activeDriverIndex}.driverId`, String(created.id), { shouldValidate: true, shouldDirty: true });
        }
      }
      setIsCreateDriverOpen(false);
    } catch (error: any) {
      toast.error(applyApiFormErrors(error, form.setError, { knownFields: Object.keys(form.getValues()) }) || 'Gagal menambahkan data driver');
    }
  };

  const handleCreateArmadaSubmit = async (data: ArmadaPayload) => {
    try {
      const created = await createArmadaMutation.mutateAsync(data);
      toast.success('Data armada berhasil ditambahkan');
      if (created?.id) {
        setLocalArmadas((prev) => [...prev, created]);
        if (activeVehicleIndex !== null) {
          setValue(`items.${activeVehicleIndex}.vehicleId`, String(created.id), { shouldValidate: true, shouldDirty: true });
        }
      }
      setIsCreateArmadaOpen(false);
    } catch (error: any) {
      toast.error(applyApiFormErrors(error, form.setError, { knownFields: Object.keys(form.getValues()) }) || 'Gagal menambahkan data armada');
    }
  };

  const defaultCustomerOption = React.useMemo<SearchableSelectOption[]>(() => {
    if (!initialData?.customer?.id) return [];
    return [
      {
        value: String(initialData.customer.id),
        label: initialData.customer.name,
        subtitle: initialData.customer.code,
      },
    ];
  }, [initialData?.customer]);

  const defaultTarifOptions = React.useMemo<SearchableSelectOption[]>(() => {
    if (!initialData?.tarifs?.length) return [];
    return initialData.tarifs
      .filter((item) => item.tarifId || item.tarif?.id)
      .map((item) => {
        const id = item.tarifId || item.tarif?.id;
        const formattedTarif = item.tarif ? formatTarifRouteName(item.tarif, '') : '';
        const routeLabel =
          formattedTarif ||
          [item.loadingIn, item.loadingOut].filter(Boolean).join(' ➔ ') ||
          `Tarif #${id}`;
        return {
          value: String(id),
          label: routeLabel,
          subtitle: item.tarif?.customer?.name,
        };
      });
  }, [initialData?.tarifs]);

  const localCustomerOptions = React.useMemo<SearchableSelectOption[]>(
    () =>
      localCustomers.map((item) => ({
        value: String(item.id),
        label: item.name,
        subtitle: item.code,
      })),
    [localCustomers],
  );

  const mergedCustomerOptions = React.useMemo(() => {
    const merged = mergeSelectOptions(customerOptions, defaultCustomerOption);
    const existingValues = new Set(merged.map((o) => o.value));
    const filteredLocal = localCustomerOptions.filter((o) => !existingValues.has(o.value));
    return [...merged, ...filteredLocal];
  }, [customerOptions, defaultCustomerOption, localCustomerOptions]);

  const combinedTarifRecords = React.useMemo(() => {
    const map = new Map<string | number, Tarif>();
    tarifRecords.forEach((t) => map.set(t.id, t));
    localTarifRecords.forEach((t) => map.set(t.id, t));
    return Array.from(map.values());
  }, [tarifRecords, localTarifRecords]);

  const localTarifOptions = React.useMemo<SearchableSelectOption[]>(
    () =>
      localTarifRecords.map((item) => ({
        value: String(item.id),
        label: formatTarifRouteName(item) || `Tarif #${item.id}`,
        subtitle: item.customer?.name,
      })),
    [localTarifRecords],
  );

  const mergedTarifOptions = React.useMemo(() => {
    const base = mergeSelectOptions(tarifOptions, defaultTarifOptions);
    const existing = new Set(base.map((o) => o.value));
    const filteredLocal = localTarifOptions.filter((o) => !existing.has(o.value));
    return [...base, ...filteredLocal];
  }, [tarifOptions, defaultTarifOptions, localTarifOptions]);

  const localDriverOptions = React.useMemo<SearchableSelectOption[]>(
    () =>
      localDrivers.map((item) => ({
        value: String(item.id),
        label: item.name,
        subtitle: item.code,
      })),
    [localDrivers],
  );

  const mergedDriverOptions = React.useMemo(() => {
    const existing = new Set(driverOptions.map((o) => o.value));
    const filteredLocal = localDriverOptions.filter((o) => !existing.has(o.value));
    return [...driverOptions, ...filteredLocal];
  }, [driverOptions, localDriverOptions]);

  const mergedVehicleOptions = React.useMemo(() => {
    const result: Record<OrderListVehicleType, SearchableSelectOption[]> = {
      fuso: [...(vehicleOptions.fuso || [])],
      cdd: [...(vehicleOptions.cdd || [])],
      towing: [...(vehicleOptions.towing || [])],
    };

    localArmadas.forEach((armada) => {
      const typeKey = (armada.type?.toLowerCase() || 'fuso') as OrderListVehicleType;
      if (result[typeKey]) {
        if (!result[typeKey].some((o) => o.value === String(armada.id))) {
          result[typeKey].unshift({
            value: String(armada.id),
            label: armada.registrationNumber || armada.registration_number || `Armada #${armada.id}`,
            subtitle: (armada.type || typeKey).toUpperCase(),
          });
        }
      }
    });

    return result;
  }, [vehicleOptions, localArmadas]);

  const form = useForm<OrderListFormValues>({
    resolver: zodResolver(orderListFormSchema),
    defaultValues: {
      customerId: initialData?.customerId ? String(initialData.customerId) : '',
      status: initialData?.status ?? 'draft',
      hasPpn: Boolean(initialData?.hasPpn),
      hasPph: Boolean(initialData?.hasPph),
      ppnRate: Number(initialData?.ppnRate ?? 1.1),
      pphRate: Number(initialData?.pphRate ?? 2),
      invoiceBill: Number(initialData?.billInvoice ?? 0),
      ppn: Number(initialData?.ppn ?? 0),
      pph: Number(initialData?.pph ?? 0),
      ujDriver: Number(initialData?.ujDriver ?? 0),
      note: initialData?.note ?? '',
      items: toItemDefaults(initialData),
    },
  });

  const {
    control,
    register,
    handleSubmit,
    getValues,
    reset,
    setValue,
  } = form;

  React.useEffect(() => {
    reset({
      customerId: initialData?.customerId ? String(initialData.customerId) : '',
      status: initialData?.status ?? 'draft',
      hasPpn: Boolean(initialData?.hasPpn),
      hasPph: Boolean(initialData?.hasPph),
      ppnRate: Number(initialData?.ppnRate ?? 1.1),
      pphRate: Number(initialData?.pphRate ?? 2),
      invoiceBill: Number(initialData?.billInvoice ?? 0),
      ppn: Number(initialData?.ppn ?? 0),
      pph: Number(initialData?.pph ?? 0),
      ujDriver: Number(initialData?.ujDriver ?? 0),
      note: initialData?.note ?? '',
      items: toItemDefaults(initialData),
    });
  }, [initialData, reset]);

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const watchedItems = useWatch({ control, name: 'items' });
  const watchedHasPpn = useWatch({ control, name: 'hasPpn' });
  const watchedHasPph = useWatch({ control, name: 'hasPph' });
  const watchedPpnRate = useWatch({ control, name: 'ppnRate' });
  const watchedPphRate = useWatch({ control, name: 'pphRate' });
  const invoiceBill = useWatch({ control, name: 'invoiceBill' });
  const watchedPpn = useWatch({ control, name: 'ppn' });
  const watchedPph = useWatch({ control, name: 'pph' });

  const isPpnCustomRef = React.useRef(false);
  const isPphCustomRef = React.useRef(false);

  const watchedUjDriver = useWatch({ control, name: 'ujDriver' });
const collectSelectedItemIds = (
  items: OrderListFormValues['items'] | undefined,
  field: 'tarifId' | 'vehicleId' | 'driverId',
): string[] => {
  const ids = new Set<string>();
  (items ?? []).forEach((item) => {
    const value = item?.[field];
    if (value) ids.add(String(value));
  });
  return Array.from(ids);
};

  const selectedTarifIds = React.useMemo(() => collectSelectedItemIds(watchedItems, 'tarifId'), [watchedItems]);
  const selectedVehicleIds = React.useMemo(() => collectSelectedItemIds(watchedItems, 'vehicleId'), [watchedItems]);

  const selectedDriverIds = React.useMemo(() => collectSelectedItemIds(watchedItems, 'driverId'), [watchedItems]);

  const appendCargoItem = React.useCallback(
    (itemIndex: number) => {
      const current = getValues(`items.${itemIndex}.cargoItems`) ?? [];
      setValue(`items.${itemIndex}.cargoItems`, [...current, createCargoItem()], { shouldDirty: true, shouldTouch: true });
    },
    [getValues, setValue],
  );

  const removeCargoItem = React.useCallback(
    (itemIndex: number, cargoIndex: number) => {
      const current = getValues(`items.${itemIndex}.cargoItems`) ?? [];
      if (current.length <= 1) return;
      const next = current.filter((_, index) => index !== cargoIndex);
      setValue(`items.${itemIndex}.cargoItems`, next, { shouldDirty: true, shouldTouch: true });
    },
    [getValues, setValue],
  );

  const getTarifById = React.useCallback(
    (tarifId: string): Tarif | undefined => {
      const fromLookup = combinedTarifRecords.find((item) => String(item.id) === tarifId);
      if (fromLookup) return fromLookup;

      const fromInitial = initialData?.tarifs?.find((item) => String(item.tarifId) === tarifId)?.tarif;
      if (fromInitial) {
        return {
          id: fromInitial.id,
          uuid: fromInitial.uuid,
          customerId: Number(fromInitial.customerId ?? 0),
          loadingIn: fromInitial.loadingIn,
          loadingOut: fromInitial.loadingOut,
          distance: Number(fromInitial.distance ?? 0),
          ujTowing: fromInitial.ujTowing ?? null,
          ujCdd: fromInitial.ujCdd ?? null,
          ujFuso: fromInitial.ujFuso ?? null,
          invCdd: fromInitial.invCdd ?? null,
          invFuso: fromInitial.invFuso ?? null,
          customer: fromInitial.customer,
        };
      }
      return undefined;
    },
    [initialData?.tarifs, combinedTarifRecords],
  );

  const hasDuplicateItemField = React.useCallback(
    (index: number, field: 'tarifId' | 'vehicleId' | 'driverId', value: string) =>
      Boolean(value) &&
      (getValues('items') ?? []).some((item, idx) => idx !== index && String(item?.[field] ?? '') === String(value)),
    [getValues],
  );

  const handleTarifChange = React.useCallback(
    (index: number, tarifId: string, tarifOverride?: Tarif) => {
      if (hasDuplicateItemField(index, 'tarifId', tarifId)) {
        toast.error('Tarif ini sudah ditambahkan pada rute lain');
        return;
      }

      setValue(`items.${index}.tarifId`, tarifId, { shouldValidate: true, shouldDirty: true });
      const matchedTarif = tarifOverride ?? getTarifById(tarifId);
      if (!matchedTarif) return;

      const nextVehicleType = watchedItems?.[index]?.vehicleType ?? 'fuso';
      const fee = getVehicleFee(matchedTarif, nextVehicleType);

      setValue(`items.${index}.loadingIn`, matchedTarif.loadingIn ?? '', { shouldDirty: true });
      setValue(`items.${index}.loadingOut`, matchedTarif.loadingOut ?? '', { shouldDirty: true });
      setValue(`items.${index}.driverFee`, fee.driverFee, { shouldDirty: true });
      setValue(`items.${index}.expeditionInvoice`, fee.invoice, { shouldDirty: true });
    },
    [getTarifById, hasDuplicateItemField, setValue, watchedItems],
  );

  const handleVehicleTypeChange = React.useCallback(
    (index: number, vehicleType: OrderListVehicleType) => {
      setValue(`items.${index}.vehicleType`, vehicleType, { shouldValidate: true, shouldDirty: true });
      setValue(`items.${index}.vehicleId`, '', { shouldValidate: true, shouldDirty: true });
      const tarifId = watchedItems?.[index]?.tarifId ?? '';
      const matchedTarif = getTarifById(tarifId);
      const fee = getVehicleFee(matchedTarif, vehicleType);
      setValue(`items.${index}.driverFee`, fee.driverFee, { shouldDirty: true });
      setValue(`items.${index}.expeditionInvoice`, fee.invoice, { shouldDirty: true });
    },
    [getTarifById, setValue, watchedItems],
  );

  React.useEffect(() => {
    (watchedItems ?? []).forEach((item, index) => {
      if (!item?.tarifId) return;
      const matchedTarif = getTarifById(String(item.tarifId));
      if (!matchedTarif) return;
      if (!item.loadingIn && matchedTarif.loadingIn) {
        setValue(`items.${index}.loadingIn`, matchedTarif.loadingIn, { shouldValidate: true });
      }
      if (!item.loadingOut && matchedTarif.loadingOut) {
        setValue(`items.${index}.loadingOut`, matchedTarif.loadingOut, { shouldValidate: true });
      }
    });
  }, [getTarifById, setValue, watchedItems]);

  React.useEffect(() => {
    const totalDriver = (watchedItems ?? []).reduce((sum, item) => sum + Number(item?.driverFee ?? 0), 0);
    setValue('ujDriver', totalDriver, { shouldDirty: true });
  }, [setValue, watchedItems]);

  React.useEffect(() => {
    const totalInvoice = (watchedItems ?? []).reduce((sum, item) => sum + Number(item?.expeditionInvoice ?? 0), 0);
    setValue('invoiceBill', totalInvoice, { shouldDirty: true });
  }, [setValue, watchedItems]);

  const [ppnInfo, setPpnInfo] = React.useState<{ name: string; rate: number } | null>(null);
  const [pphInfo, setPphInfo] = React.useState<{ name: string; rate: number } | null>(null);
  const [isLoadingFormula, setIsLoadingFormula] = React.useState(false);

  const vehicleType = watchedItems?.[0]?.vehicleType;
  const tarifIds = React.useMemo(() => {
    return (watchedItems ?? [])
      .map((item) => Number(item?.tarifId))
      .filter((id) => !Number.isNaN(id) && id > 0);
  }, [watchedItems]);

  React.useEffect(() => {
    if (!vehicleType || tarifIds.length === 0 || !invoiceBill) {
      return;
    }

    const fetchFormula = async () => {
      setIsLoadingFormula(true);
      try {
        const formula = await getOrderListFormula({
          vehicle_type: vehicleType,
          tarif_ids: tarifIds,
          bill_invoice: Number(invoiceBill),
        });

        setPpnInfo({ name: formula.ppn.name, rate: formula.ppn.rate });
        setPphInfo({ name: formula.pph.name, rate: formula.pph.rate });

        if (initialData?.ppnRate == null) {
          setValue('ppnRate', formula.ppn.rate, { shouldDirty: false });
        }
        if (initialData?.pphRate == null) {
          setValue('pphRate', formula.pph.rate, { shouldDirty: false });
        }

        const activePpnRate = Number(initialData?.ppnRate ?? formula.ppn.rate ?? 0);
        const activePphRate = Number(initialData?.pphRate ?? formula.pph.rate ?? 0);

        if (!isPpnCustomRef.current) {
          setValue(
            'ppn',
            watchedHasPpn ? Math.round(Number(invoiceBill || 0) * (activePpnRate / 100)) : 0,
            { shouldDirty: true },
          );
        }
        if (!isPphCustomRef.current) {
          setValue(
            'pph',
            watchedHasPph ? Math.round(Number(invoiceBill || 0) * (activePphRate / 100)) : 0,
            { shouldDirty: true },
          );
        }
        setValue('ujDriver', formula.uj_driver, { shouldDirty: true });
      } catch (error) {
        console.error('Failed to fetch formula:', error);
      } finally {
        setIsLoadingFormula(false);
      }
    };

    fetchFormula();
  }, [vehicleType, tarifIds, invoiceBill, watchedHasPpn, watchedHasPph, initialData?.ppnRate, initialData?.pphRate, setValue]);

  React.useEffect(() => {
    const baseBill = Number(invoiceBill || 0);
    if (!watchedHasPpn) {
      setValue('ppn', 0);
      return;
    }
    if (!isPpnCustomRef.current) {
      const rate = Number(watchedPpnRate ?? 0);
      setValue('ppn', Math.round(baseBill * (rate / 100)), { shouldDirty: true });
    }
  }, [invoiceBill, watchedHasPpn, watchedPpnRate, setValue]);

  React.useEffect(() => {
    const baseBill = Number(invoiceBill || 0);
    if (!watchedHasPph) {
      setValue('pph', 0);
      return;
    }
    if (!isPphCustomRef.current) {
      const rate = Number(watchedPphRate ?? 0);
      setValue('pph', Math.round(baseBill * (rate / 100)), { shouldDirty: true });
    }
  }, [invoiceBill, watchedHasPph, watchedPphRate, setValue]);

  const onInvalid = (errs: any) => {
    console.error('Form validation failed:', errs);
    const findFirstMessage = (node: unknown): string | null => {
      if (!node || typeof node !== 'object') return null;
      if ('message' in node && typeof (node as any).message === 'string' && (node as any).message.trim()) {
        return (node as any).message;
      }
      for (const value of Object.values(node as Record<string, unknown>)) {
        const found = findFirstMessage(value);
        if (found) return found;
      }
      return null;
    };
    toast.error(findFirstMessage(errs) || 'Form tidak valid. Harap periksa kembali inputan Anda.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: 'Order List', onClick: () => router.push(`/dashboard/${slug}/order-list`) },
          { label: mode === 'create' ? 'Tambah Order List' : 'Edit Order List' }
        ]}
        title={mode === 'create' ? 'Tambah Data Order List' : 'Edit Data Order List'}
        subtitle={
          mode === 'create'
            ? 'Buat pesanan baru dan tentukan rute serta muatan terkait.'
            : 'Perbarui informasi pesanan, rute, dan muatan terkait.'
        }
        onBack={() => router.push(`/dashboard/${slug}/order-list`)}
      />

      <Form {...form}>
        <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6">
          <input autoComplete="off" type="hidden" {...register('status')} />

          {/* ── Main form container matching UnitTransactionForm card style ── */}
          <div className="rounded-md border border-slate-200 bg-white p-5 md:p-8 shadow-sm space-y-8">

            {/* ── Section 1: Informasi Utama ── */}
            <div>
              <h2 className="text-lg font-semibold text-foreground tracking-tight">Informasi Utama</h2>
              <p className="text-sm text-gray-500 mt-1">Tentukan catatan atau keterangan tambahan pesanan</p>
              <div className="h-px bg-muted/60" />
            </div>

            <div className="grid grid-cols-1 gap-6">
              <FormField
                control={control}
                name="note"
                render={({ field }) => (
                  <FormItem className="relative pb-5">
                    <FormLabel className="text-sm font-medium">Catatan / Keterangan</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Tambahkan catatan jika diperlukan..."
                        className="bg-transparent min-h-[42px] resize-none"
                        {...field}
                        value={field.value ?? ''}
                      />
                    </FormControl>
                    <FormMessage className="absolute bottom-0 text-[11px] leading-none mt-0" />
                  </FormItem>
                )}
              />
            </div>

            {/* ── Section 2: Detail Rute & Muatan ── */}
            <div>
              <h2 className="text-lg font-semibold text-foreground tracking-tight">Detail Rute & Muatan</h2>
              <p className="text-sm text-gray-500 mt-1">Kelola rute ekspedisi, tipe armada, dan barang muatan</p>
            </div>

            <div className="space-y-6">
              {fields.map((field, index) => {
                const item = watchedItems?.[index];
                const tarif = getTarifById(item?.tarifId ?? '');

                return (
                  <div
                    key={field.id}
                    className="rounded-md border border-slate-200 bg-slate-50/20 p-5 md:p-6 space-y-6 relative hover:border-slate-300 transition-all duration-200"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900 px-3 py-1 bg-slate-100/80 rounded-md">
                        RUTE #{index + 1}
                      </span>
                      {fields.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => remove(index)}
                          className="h-8 px-2 text-xs font-semibold text-red-500 hover:text-red-600 hover:bg-red-50 rounded-md flex items-center gap-1.5"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus Rute
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <FormField
                        control={control}
                        name={`items.${index}.customerId`}
                        render={({ field: customerField }) => (
                          <FormItem className="flex flex-col min-w-0 relative pb-5">
                            <FormLabel className="text-sm font-medium">Customer<RequiredMark /></FormLabel>
                            <FormControl>
                              <SelectAdd
                                onAdd={() => {
                                  setActiveCustomerIndex(index);
                                  customerForm.reset({
                                    name: '',
                                    address: '',
                                    npwp: '',
                                    pic: '',
                                    phone: '',
                                    map_link: '',
                                  });
                                  setIsCreateCustomerOpen(true);
                                }}
                                addLabel="Tambah customer"
                                addVariant="default"
                              >
                                <SearchableSelect
                                  value={customerField.value}
                                  onChange={customerField.onChange}
                                  options={mergedCustomerOptions}
                                  placeholder="Pilih customer"
                                  searchPlaceholder="Cari customer..."
                                  loading={customerLoading}
                                  onSearchChange={onCustomerSearch}
                                  className="bg-transparent"
                                />
                              </SelectAdd>
                            </FormControl>
                            <FormMessage className="absolute bottom-0 text-[11px] leading-none mt-0" />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={control}
                        name={`items.${index}.tarifId`}
                        render={({ field: controllerField }) => (
                          <FormItem className="flex flex-col min-w-0 relative pb-5">
                            <FormLabel className="text-sm font-medium">Pilih Rute / Tarif<RequiredMark /></FormLabel>
                            <FormControl>
                              <SelectAdd
                                onAdd={() => {
                                  setActiveTarifIndex(index);
                                  setIsCreateTarifOpen(true);
                                }}
                                addLabel="Tambah tarif"
                                addVariant="default"
                              >
                                <SearchableSelect
                                  value={controllerField.value}
                                  onChange={(value) => handleTarifChange(index, value)}
                                  options={mergedTarifOptions}
                                  placeholder="Pilih tarif"
                                  searchPlaceholder="Cari tarif..."
                                  loading={tarifLoading}
                                  onSearchChange={onTarifSearch}
                                  disabledValues={selectedTarifIds.filter((value) => value !== String(controllerField.value ?? ''))}
                                  className="bg-transparent"
                                />
                              </SelectAdd>
                            </FormControl>
                            <FormMessage className="absolute bottom-0 text-[11px] leading-none mt-0" />
                          </FormItem>
                        )}
                      />

                      <FormItem className="relative pb-5">
                        <FormLabel className="text-sm font-medium">Loading In</FormLabel>
                        <FormControl>
                          <Input
                            readOnly
                            value={item?.loadingIn || tarif?.loadingIn || ''}
                            placeholder="Terisi otomatis..."
                            className="bg-slate-50 border-slate-200 cursor-default"
                          />
                        </FormControl>
                      </FormItem>

                      <FormItem className="relative pb-5">
                        <FormLabel className="text-sm font-medium">Loading Out</FormLabel>
                        <FormControl>
                          <Input
                            readOnly
                            value={item?.loadingOut || tarif?.loadingOut || ''}
                            placeholder="Terisi otomatis..."
                            className="bg-slate-50 border-slate-200 cursor-default"
                          />
                        </FormControl>
                      </FormItem>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
                      <FormField
                        control={control}
                        name={`items.${index}.deliveryDestination`}
                        render={({ field: controllerField }) => (
                          <FormItem className="relative pb-5">
                            <FormLabel className="text-sm font-medium">Tujuan Kirim<RequiredMark /></FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Contoh: Nama PT / Alamat Detail"
                                className="bg-transparent"
                                {...controllerField}
                              />
                            </FormControl>
                            <FormMessage className="absolute bottom-0 text-[11px] leading-none mt-0" />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={control}
                        name={`items.${index}.vehicleType`}
                        render={({ field: controllerField }) => (
                          <FormItem className="flex flex-col relative pb-5">
                            <FormLabel className="text-sm font-medium">Tipe Armada<RequiredMark /></FormLabel>
                            <FormControl>
                              <Select
                                value={controllerField.value}
                                onValueChange={(value: OrderListVehicleType) => handleVehicleTypeChange(index, value)}
                              >
                                <SelectTrigger className="bg-transparent disabled:bg-slate-50 disabled:opacity-100 disabled:cursor-not-allowed">
                                  <SelectValue placeholder="Pilih armada" />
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
                            <FormMessage className="absolute bottom-0 text-[11px] leading-none mt-0" />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={control}
                        name={`items.${index}.vehicleId`}
                        render={({ field: controllerField }) => (
                          <FormItem className="flex flex-col relative pb-5">
                            <FormLabel className="text-sm font-medium">Armada/Kendaraan<RequiredMark /></FormLabel>
                            <FormControl>
                              <SelectAdd
                                onAdd={() => {
                                  setActiveVehicleIndex(index);
                                  setIsCreateArmadaOpen(true);
                                }}
                                addLabel="Tambah armada"
                                addVariant="default"
                              >
                                <SearchableSelect
                                  value={controllerField.value}
                                  onChange={(value) => {
                                    if (hasDuplicateItemField(index, 'vehicleId', value)) {
                                      toast.error('Armada ini sudah ditambahkan pada rute lain');
                                      return;
                                    }
                                    controllerField.onChange(value);
                                  }}
                                  options={mergedVehicleOptions[item?.vehicleType ?? 'fuso']}
                                  placeholder="Pilih kendaraan"
                                  searchPlaceholder="Cari nomor polisi..."
                                  loading={vehicleLoading}
                                  onSearchChange={onVehicleSearch}
                                  disabledValues={selectedVehicleIds.filter((value) => value !== String(controllerField.value ?? ''))}
                                />
                              </SelectAdd>
                            </FormControl>
                            <FormMessage className="absolute bottom-0 text-[11px] leading-none mt-0" />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={control}
                        name={`items.${index}.driverId`}
                        render={({ field: controllerField }) => (
                          <FormItem className="flex flex-col relative pb-5">
                            <FormLabel className="text-sm font-medium">Driver<RequiredMark /></FormLabel>
                            <FormControl>
                              <SelectAdd
                                onAdd={() => {
                                  setActiveDriverIndex(index);
                                  setIsCreateDriverOpen(true);
                                }}
                                addLabel="Tambah driver"
                                addVariant="default"
                              >
                                <SearchableSelect
                                  value={controllerField.value}
                                  onChange={(value) => {
                                    if (hasDuplicateItemField(index, 'driverId', value)) {
                                      toast.error('Driver ini sudah ditambahkan pada rute lain');
                                      return;
                                    }
                                    controllerField.onChange(value);
                                  }}
                                  options={mergedDriverOptions}
                                  placeholder="Pilih driver"
                                  searchPlaceholder="Cari driver..."
                                  loading={driverLoading}
                                  onSearchChange={onDriverSearch}
                                  disabledValues={selectedDriverIds.filter((value) => value !== String(controllerField.value ?? ''))}
                                />
                              </SelectAdd>
                            </FormControl>
                            <FormMessage className="absolute bottom-0 text-[11px] leading-none mt-0" />
                          </FormItem>
                        )}
                      />
                    </div>

                    {tarif && (
                      <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-500 font-medium">
                        Rute Terpilih: {formatTarifRouteName(tarif)}
                      </div>
                    )}

                    <div className="h-px bg-slate-200/60 my-2" />

                    {/* ── Muatan Section ── */}
                    <div className="space-y-4">
                      <span className="text-sm font-semibold text-slate-700 block">Daftar Muatan</span>

                      <div className="space-y-3">
                        <div className="flex items-center gap-3 w-full">
                          <div className="flex-1">
                            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Nama Muatan<RequiredMark /></span>
                          </div>
                          <div className="w-[120px]">
                            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Qty<RequiredMark /></span>
                          </div>
                          <div className="w-10 shrink-0" />
                        </div>

                        {(item?.cargoItems ?? []).map((cargoItem, cargoIndex) => {
                          const cargoKey = cargoItem?.localId || `cargo-${index}-${cargoIndex}`;
                          const cargoCount = item?.cargoItems?.length ?? 0;
                          return (
                            <div key={cargoKey} className="flex items-start gap-3 w-full">
                              <input autoComplete="off"
                                type="hidden"
                                {...register(`items.${index}.cargoItems.${cargoIndex}.localId`)}
                              />
                              <div className="flex-1 space-y-1">
                                <Input
                                  placeholder="Contoh: Honda Vario"
                                  className="bg-transparent"
                                  {...register(`items.${index}.cargoItems.${cargoIndex}.loadContent`, { required: 'Muatan wajib diisi' })}
                                />
                              </div>

                              <div className="w-[120px] space-y-1">
                                <Input
                                  type="number"
                                  min={1}
                                  placeholder="1"
                                  className="bg-transparent"
                                  {...register(`items.${index}.cargoItems.${cargoIndex}.qty`, {
                                    valueAsNumber: true,
                                    required: 'Qty wajib diisi',
                                    setValueAs: (value) => value === '' ? 1 : Number(value),
                                    min: { value: 1, message: 'Qty minimal 1' },
                                  })}
                                />
                              </div>

                              <div className="shrink-0 flex items-center h-10">
                                {cargoCount > 1 && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    onClick={() => removeCargoItem(index, cargoIndex)}
                                    className="h-10 w-10 rounded-md border-red-200 hover:bg-red-50"
                                  >
                                    <Trash2 className="h-4 w-4 text-red-500" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <Button
                        type="button"
                        variant="default"
                        onClick={() => appendCargoItem(index)}
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Tambah Muatan
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <Button
              type="button"
              variant="default"
              onClick={() => {
                const currentVehicleType = watchedItems?.[0]?.vehicleType ?? 'fuso';
                append({
                  localId: createItemId(),
                  customerId: '',
                  tarifId: '',
                  vehicleType: currentVehicleType,
                  vehicleId: '',
                  driverId: '',
                  loadingIn: '',
                  loadingOut: '',
                  deliveryDestination: '',
                  cargoItems: [createCargoItem()],
                  driverFee: 0,
                  expeditionInvoice: 0,
                });
              }}
              className="w-full"
            >
              <Plus className="h-4 w-4 mr-2" />
              Tambah Rute Baru
            </Button>

            {/* ── Section 3: Informasi Biaya ── */}
            <div className="pt-4">
              <h2 className="text-lg font-semibold text-foreground tracking-tight">Informasi Biaya</h2>
              <p className="text-sm text-gray-500 mt-1">Uang jalan driver, tagihan invoice ekspedisi, dan perhitungan PPN</p>
              <div className="my-4 h-px bg-muted/60" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <FormField
                control={control}
                name="ujDriver"
                render={({ field }) => (
                  <FormItem className="relative pb-5">
                    <FormLabel className="text-sm font-medium">Uang Jalan Driver (Total)</FormLabel>
                    <FormControl>
                      <MoneyInput
                        value={Number(field.value ?? 0)}
                        onChangeValue={field.onChange}
                        placeholder="Masukkan nominal UJ driver"
                        className="bg-transparent"
                      />
                    </FormControl>
                    <FormMessage className="absolute bottom-0 text-[11px] leading-none mt-0" />
                  </FormItem>
                )}
              />

              <FormField
                control={control}
                name="invoiceBill"
                render={({ field }) => (
                  <FormItem className="relative pb-5">
                    <FormLabel className="text-sm font-medium">Invoice Ekspedisi<RequiredMark /></FormLabel>
                    <FormControl>
                      <MoneyInput
                        value={Number(field.value ?? 0)}
                        onChangeValue={field.onChange}
                        placeholder="Masukkan nominal invoice"
                        className="bg-transparent"
                      />
                    </FormControl>
                    <FormMessage className="absolute bottom-0 text-[11px] leading-none mt-0" />
                  </FormItem>
                )}
              />

              <div className="space-y-2">
                <FormField
                  control={control}
                  name="ppn"
                  render={({ field }) => (
                    <FormItem className="relative pb-1">
                      <div className="flex items-center justify-between gap-2">
                        <FormLabel className="text-sm font-medium">
                          PPN ({Number(watchedPpnRate ?? ppnInfo?.rate ?? 1.1)}%)
                        </FormLabel>
                        <FormField
                          control={control}
                          name="ppnRate"
                          render={({ field: rateField }) => (
                            <div className="flex items-center gap-1">
                              <Input
                                type="number"
                                step="0.1"
                                min={0}
                                max={100}
                                disabled={!watchedHasPpn}
                                value={Number(rateField.value ?? 0)}
                                onChange={(e) => {
                                  isPpnCustomRef.current = false;
                                  const raw = parseFloat(e.target.value);
                                  const nextRate = Number.isFinite(raw) ? Math.min(100, Math.max(0, raw)) : 0;
                                  rateField.onChange(nextRate);
                                }}
                                className="h-7 w-16 px-2 text-right text-xs tabular-nums bg-white disabled:bg-slate-50"
                                aria-label="Persentase PPN"
                              />
                              <span className="text-xs text-slate-500">%</span>
                            </div>
                          )}
                        />
                      </div>
                      <FormControl>
                        <MoneyInput
                          value={Number(field.value ?? 0)}
                          onChangeValue={(val) => {
                            isPpnCustomRef.current = true;
                            field.onChange(Number.isFinite(val) ? val : 0);
                          }}
                          disabled={!watchedHasPpn}
                          placeholder={watchedHasPpn ? 'Masukkan nominal PPN' : 'Centang untuk mengisi PPN'}
                          className={
                            watchedHasPpn
                              ? 'bg-transparent'
                              : 'bg-slate-50 border-slate-200 cursor-not-allowed'
                          }
                        />
                      </FormControl>
                      <FormMessage className="text-[11px] leading-none mt-1" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={control}
                  name="hasPpn"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center space-x-2 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={Boolean(field.value)}
                          onCheckedChange={(checked) => {
                            const next = Boolean(checked);
                            isPpnCustomRef.current = false;
                            field.onChange(next);
                            if (!next) {
                              setValue('ppn', 0, { shouldDirty: true });
                            }
                          }}
                        />
                      </FormControl>
                      <FormLabel className="text-xs font-medium text-slate-700 cursor-pointer">
                        Tambahkan PPN
                      </FormLabel>
                    </FormItem>
                  )}
                />
              </div>

              <div className="space-y-2">
                <FormField
                  control={control}
                  name="pph"
                  render={({ field }) => (
                    <FormItem className="relative pb-1">
                      <div className="flex items-center justify-between gap-2">
                        <FormLabel className="text-sm font-medium">
                          PPh ({Number(watchedPphRate ?? pphInfo?.rate ?? 2)}%)
                        </FormLabel>
                        <FormField
                          control={control}
                          name="pphRate"
                          render={({ field: rateField }) => (
                            <div className="flex items-center gap-1">
                              <Input
                                type="number"
                                step="0.1"
                                min={0}
                                max={100}
                                disabled={!watchedHasPph}
                                value={Number(rateField.value ?? 0)}
                                onChange={(e) => {
                                  isPphCustomRef.current = false;
                                  const raw = parseFloat(e.target.value);
                                  const nextRate = Number.isFinite(raw) ? Math.min(100, Math.max(0, raw)) : 0;
                                  rateField.onChange(nextRate);
                                }}
                                className="h-7 w-16 px-2 text-right text-xs tabular-nums bg-white disabled:bg-slate-50"
                                aria-label="Persentase PPh"
                              />
                              <span className="text-xs text-slate-500">%</span>
                            </div>
                          )}
                        />
                      </div>
                      <FormControl>
                        <MoneyInput
                          value={Number(field.value ?? 0)}
                          onChangeValue={(val) => {
                            isPphCustomRef.current = true;
                            field.onChange(Number.isFinite(val) ? val : 0);
                          }}
                          disabled={!watchedHasPph}
                          placeholder={watchedHasPph ? 'Masukkan nominal PPh' : 'Centang untuk mengisi PPh'}
                          className={
                            watchedHasPph
                              ? 'bg-transparent'
                              : 'bg-slate-50 border-slate-200 cursor-not-allowed'
                          }
                        />
                      </FormControl>
                      <FormMessage className="text-[11px] leading-none mt-1" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={control}
                  name="hasPph"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center space-x-2 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={Boolean(field.value)}
                          onCheckedChange={(checked) => {
                            const next = Boolean(checked);
                            isPphCustomRef.current = false;
                            field.onChange(next);
                            if (!next) {
                              setValue('pph', 0, { shouldDirty: true });
                            }
                          }}
                        />
                      </FormControl>
                      <FormLabel className="text-xs font-medium text-slate-700 cursor-pointer">
                        Tambahkan PPh
                      </FormLabel>
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 rounded-md border border-dashed border-slate-200 bg-slate-50/50 p-4 text-sm text-slate-600 font-medium sm:flex-row sm:items-center sm:justify-between">
              <span>
                Ringkasan biaya: UJ Driver {formatOrderCurrency(Number(watchedUjDriver ?? 0))} • Invoice {formatOrderCurrency(Number(invoiceBill ?? 0))} • PPN {formatOrderCurrency(Number(watchedPpn ?? 0))} • PPh {formatOrderCurrency(Number(watchedPph ?? 0))}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  variant="outline"
                  className={
                    watchedHasPpn
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 rounded-full text-[11px]'
                      : 'border-slate-200 bg-slate-100 text-slate-600 rounded-full text-[11px]'
                  }
                >
                  {watchedHasPpn ? 'Melampirkan PPN' : 'Tanpa PPN'}
                </Badge>
                <Badge
                  variant="outline"
                  className={
                    watchedHasPph
                      ? 'border-blue-200 bg-blue-50 text-blue-700 rounded-full text-[11px]'
                      : 'border-slate-200 bg-slate-100 text-slate-600 rounded-full text-[11px]'
                  }
                >
                  {watchedHasPph ? 'Melampirkan PPh' : 'Tanpa PPh'}
                </Badge>
              </div>
            </div>

            {/* ── Form Actions ── */}
            <div className="flex items-end justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                variant="default"
              >
                {isSubmitting ? (
                  'Menyimpan...'
                ) : (
                  <>
                    Simpan
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </Form>

      <CustomerFormModal
        open={isCreateCustomerOpen}
        onOpenChange={(nextOpen) => {
          setIsCreateCustomerOpen(nextOpen);
          if (!nextOpen) {
            customerForm.reset({
              name: '',
              address: '',
              npwp: '',
              pic: '',
              phone: '',
              map_link: '',
            });
          }
        }}
        form={customerForm}
        onSubmit={handleCreateCustomerSubmit}
        title="Tambah Data Customer"
        description="Masukkan detail customer baru"
        isSubmitting={createCustomerMutation.isPending}
      />

      <TarifFormModal
        isOpen={isCreateTarifOpen}
        onClose={() => setIsCreateTarifOpen(false)}
        onSave={handleCreateTarifSubmit}
        isSubmitting={createTarifMutation.isPending}
      />

      <DriverFormModal
        isOpen={isCreateDriverOpen}
        onClose={() => setIsCreateDriverOpen(false)}
        onSave={handleCreateDriverSubmit}
        companyId={companyId ?? undefined}
        userId={profile?.data?.id}
        isSubmitting={createDriverMutation.isPending}
      />

      <ArmadaFormModal
        isOpen={isCreateArmadaOpen}
        onClose={() => setIsCreateArmadaOpen(false)}
        onSave={handleCreateArmadaSubmit}
        defaultType={activeVehicleIndex !== null ? watchedItems?.[activeVehicleIndex]?.vehicleType : undefined}
        isSubmitting={createArmadaMutation.isPending}
      />
    </div>
  );
}
