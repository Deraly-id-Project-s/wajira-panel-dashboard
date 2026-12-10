import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import type { DateRange } from 'react-day-picker';
import { Download, Printer, RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MoneyInput } from '@/components/ui/money-input';
import { SearchableSelect, type SearchableSelectOption } from '@/components/ui/searchable-select';
import { useCompany } from '@/contexts/CompanyContext';
import { useSpareparts } from '@/hooks/useSparepart';
import { useTypeUnits } from '@/hooks/useTypeUnit';
import type { TransactionReportFilterValues } from '@/hooks/useTransactionReport';
import { getSuppliers } from '@/services/laporan-pembelian.service';
import { getCustomers } from '@/services/laporan-penjualan.service';
import {
  searchSparepartTransactionOptions,
  searchUnitTransactionOptions,
  type TransactionReportType,
} from '@/services/transaction-report.service';

interface TransactionReportFilterProps {
  type: TransactionReportType;
  reportItem: 'unit' | 'sparepart';
  filters: TransactionReportFilterValues;
  onApplyFilters: (filters: Partial<TransactionReportFilterValues>) => void;
  onResetFilters: () => void;
  onPrint: () => void;
  onDownload: () => void;
}

export default function TransactionReportFilter({
  type,
  reportItem,
  filters,
  onApplyFilters,
  onResetFilters,
  onPrint,
  onDownload,
}: TransactionReportFilterProps) {
  const { companyId } = useCompany();
  const isPurchase = type === 'purchase';
  const personLabel = isPurchase ? 'Supplier' : 'Customer';

  const [people, setPeople] = useState<Array<{ id: number; name: string }>>([]);
  const [isLoadingPeople, setIsLoadingPeople] = useState(false);

  const [searchInput, setSearchInput] = useState(filters.search);
  const [machineInput, setMachineInput] = useState(filters.machineNumber);
  const [chassisInput, setChassisInput] = useState(filters.chassisNumber);
  const [trxSearch, setTrxSearch] = useState('');
  const [unitTypeSearch, setUnitTypeSearch] = useState('');
  const [sparepartSearch, setSparepartSearch] = useState('');

  useEffect(() => {
    setSearchInput(filters.search);
    setMachineInput(filters.machineNumber);
    setChassisInput(filters.chassisNumber);
  }, [filters.search, filters.machineNumber, filters.chassisNumber]);

  useEffect(() => {
    setTrxSearch('');
    setUnitTypeSearch('');
    setSparepartSearch('');
  }, [reportItem, type]);

  useEffect(() => {
    let active = true;
    const loadPeople = async () => {
      setIsLoadingPeople(true);
      try {
        const res = isPurchase ? await getSuppliers() : await getCustomers();
        const rows = Array.isArray(res) ? res : (res?.data || []);
        if (active) {
          setPeople(rows.map((p: any) => ({ id: Number(p.id), name: String(p.name || '') })).filter((p: any) => p.name));
        }
      } catch {
        if (active) setPeople([]);
      } finally {
        if (active) setIsLoadingPeople(false);
      }
    };
    void loadPeople();
    return () => {
      active = false;
    };
  }, [isPurchase]);

  // Debounce text inputs so typing doesn't spam the API
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (
        searchInput !== filters.search ||
        machineInput !== filters.machineNumber ||
        chassisInput !== filters.chassisNumber
      ) {
        onApplyFilters({
          search: searchInput,
          machineNumber: machineInput,
          chassisNumber: chassisInput,
        });
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput, machineInput, chassisInput, filters.search, filters.machineNumber, filters.chassisNumber, onApplyFilters]);

  // Simple search queries for Invoice / No. Transaksi
  const unitTrxQuery = useQuery({
    queryKey: ['unit-transaction-simple-search', type, companyId ?? '', trxSearch],
    queryFn: () =>
      searchUnitTransactionOptions({
        type,
        company_id: companyId || undefined,
        search: trxSearch || undefined,
        limit: 20,
      }),
    enabled: reportItem === 'unit',
  });

  const sparepartTrxQuery = useQuery({
    queryKey: ['sparepart-transaction-simple-search', type, companyId ?? '', trxSearch, filters.sparepartId ?? ''],
    queryFn: () =>
      searchSparepartTransactionOptions({
        type,
        company_id: companyId || undefined,
        search: trxSearch || undefined,
        sparepart_id: filters.sparepartId || undefined,
        limit: 20,
      }),
    enabled: reportItem === 'sparepart',
  });

  const typeUnitsQuery = useTypeUnits({
    company_id: companyId || undefined,
    search: unitTypeSearch || undefined,
    per_page: 50,
    enabled: reportItem === 'unit',
  });

  const sparepartsQuery = useSpareparts({
    company_id: companyId || undefined,
    search: sparepartSearch || undefined,
    perPage: 50,
    enabled: reportItem === 'sparepart' && Boolean(companyId),
  });

  const dateRange = useMemo<DateRange | undefined>(() => {
    if (!filters.startDate) return undefined;
    const from = new Date(filters.startDate);
    if (Number.isNaN(from.getTime())) return undefined;
    const to = filters.endDate ? new Date(filters.endDate) : undefined;
    return {
      from,
      to: to && !Number.isNaN(to.getTime()) ? to : undefined,
    };
  }, [filters.startDate, filters.endDate]);

  const personOptions = useMemo<SearchableSelectOption[]>(
    () =>
      people.map((person) => ({
        value: person.name,
        label: person.name,
      })),
    [people],
  );

  const unitTrxOptions = useMemo<SearchableSelectOption[]>(
    () =>
      (unitTrxQuery.data ?? []).map((trx) => ({
        value: String(trx.id),
        label: trx.code,
        subtitle: trx.person_name || undefined,
      })),
    [unitTrxQuery.data],
  );

  const sparepartTrxOptions = useMemo<SearchableSelectOption[]>(
    () =>
      (sparepartTrxQuery.data ?? []).map((trx) => ({
        value: String(trx.id),
        label: trx.nota_number ? `${trx.code} (${trx.nota_number})` : trx.code,
        subtitle: [trx.person_name, trx.sparepart_name].filter(Boolean).join(' • ') || undefined,
      })),
    [sparepartTrxQuery.data],
  );

  const unitTypeOptions = useMemo<SearchableSelectOption[]>(
    () =>
      (typeUnitsQuery.data?.data ?? []).map((unit) => ({
        value: String(unit.id),
        label: unit.code ? `${unit.code} - ${unit.name}` : unit.name,
        subtitle: [unit.unitType, unit.unitModel].filter(Boolean).join(' / ') || undefined,
      })),
    [typeUnitsQuery.data?.data],
  );

  const sparepartOptions = useMemo<SearchableSelectOption[]>(
    () =>
      (sparepartsQuery.data?.data ?? []).map((sp) => ({
        value: String(sp.id),
        label: sp.code ? `${sp.code} - ${sp.name}` : sp.name,
      })),
    [sparepartsQuery.data?.data],
  );

  const handleDateChange = (newRange: DateRange | undefined) => {
    const startDate = newRange?.from ? format(newRange.from, 'yyyy-MM-dd') : null;
    const endDate = newRange?.to ? format(newRange.to, 'yyyy-MM-dd') : startDate;
    onApplyFilters({ startDate, endDate });
  };

  return (
    <div className="no-print rounded-lg border border-slate-200 bg-white p-4 shadow-xs space-y-4">
      {/* Baris Utama: Pencarian Global, Periode, Person, dan Aksi */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-12 items-end">
        <div className="lg:col-span-4 space-y-1.5">
          <Label className="text-xs font-medium text-slate-600">Pencarian</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={
                reportItem === 'unit'
                  ? `Cari no transaksi, ${personLabel.toLowerCase()}, unit, mesin, rangka...`
                  : `Cari no transaksi, ${personLabel.toLowerCase()}, sparepart...`
              }
              className="h-9 bg-white pl-8 text-xs"
            />
          </div>
        </div>

        <div className="lg:col-span-3 space-y-1.5">
          <Label className="text-xs font-medium text-slate-600">Periode Tanggal</Label>
          <DatePickerWithRange
            date={dateRange}
            onChange={handleDateChange}
            placeholder="Pilih rentang tanggal"
            className="w-full"
          />
        </div>

        <div className="lg:col-span-3 space-y-1.5">
          <Label className="text-xs font-medium text-slate-600">{personLabel}</Label>
          <SearchableSelect
            value={filters.personName}
            onChange={(val) => onApplyFilters({ personName: val })}
            options={personOptions}
            placeholder={`Semua ${personLabel}`}
            searchPlaceholder={`Cari ${personLabel.toLowerCase()}...`}
            emptyText={`${personLabel} tidak ditemukan.`}
            loading={isLoadingPeople}
            allowClear
            clearLabel={`Semua ${personLabel}`}
          />
        </div>

        <div className="lg:col-span-2 flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onResetFilters}
            className="h-9 text-xs"
            title="Reset filter"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Reset
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onPrint}
            className="h-9 text-xs"
            title="Cetak laporan"
          >
            <Printer className="mr-1.5 h-3.5 w-3.5" />
            Cetak
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDownload}
            className="h-9 text-xs"
            title="Unduh CSV"
          >
            <Download className="mr-1.5 h-3.5 w-3.5" />
            CSV
          </Button>
        </div>
      </div>

      {/* Baris Filter Spesifik Unit: Invoice Unit, Tipe Unit, No. Mesin, No. Rangka, DPP, PPN */}
      {reportItem === 'unit' ? (
        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Invoice / No. Transaksi Unit</Label>
            <SearchableSelect
              value={filters.unitTransactionId ? String(filters.unitTransactionId) : ''}
              onChange={(val) => onApplyFilters({ unitTransactionId: val ? Number(val) : null })}
              options={unitTrxOptions}
              onSearchChange={setTrxSearch}
              placeholder="Semua Invoice Unit"
              searchPlaceholder="Cari kode transaksi / customer..."
              emptyText="Invoice unit tidak ditemukan."
              loading={unitTrxQuery.isFetching}
              allowClear
              clearLabel="Semua Invoice Unit"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Tipe Unit</Label>
            <SearchableSelect
              value={filters.unitTypeId ? String(filters.unitTypeId) : ''}
              onChange={(val) => onApplyFilters({ unitTypeId: val ? Number(val) : null })}
              options={unitTypeOptions}
              onSearchChange={setUnitTypeSearch}
              placeholder="Semua Tipe Unit"
              searchPlaceholder="Cari kode atau nama tipe unit..."
              emptyText="Tipe unit tidak ditemukan."
              loading={typeUnitsQuery.isFetching}
              allowClear
              clearLabel="Semua Tipe Unit"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">No. Mesin</Label>
            <Input
              value={machineInput}
              onChange={(e) => setMachineInput(e.target.value)}
              placeholder="Cari no. mesin..."
              className="h-9 bg-white text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">No. Rangka</Label>
            <Input
              value={chassisInput}
              onChange={(e) => setChassisInput(e.target.value)}
              placeholder="Cari no. rangka..."
              className="h-9 bg-white text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Min DPP</Label>
            <MoneyInput
              currency="IDR"
              value={filters.minDpp ?? 0}
              onChangeValue={(val) => onApplyFilters({ minDpp: val > 0 ? val : null })}
              placeholder="0"
              className="h-9 bg-white text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Max DPP</Label>
            <MoneyInput
              currency="IDR"
              value={filters.maxDpp ?? 0}
              onChangeValue={(val) => onApplyFilters({ maxDpp: val > 0 ? val : null })}
              placeholder="0"
              className="h-9 bg-white text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Min PPN</Label>
            <MoneyInput
              currency="IDR"
              value={filters.minPpn ?? 0}
              onChangeValue={(val) => onApplyFilters({ minPpn: val > 0 ? val : null })}
              placeholder="0"
              className="h-9 bg-white text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Max PPN</Label>
            <MoneyInput
              currency="IDR"
              value={filters.maxPpn ?? 0}
              onChangeValue={(val) => onApplyFilters({ maxPpn: val > 0 ? val : null })}
              placeholder="0"
              className="h-9 bg-white text-xs"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Invoice / No. Transaksi Sparepart</Label>
            <SearchableSelect
              value={filters.sparepartTransactionId ? String(filters.sparepartTransactionId) : ''}
              onChange={(val) => onApplyFilters({ sparepartTransactionId: val ? Number(val) : null })}
              options={sparepartTrxOptions}
              onSearchChange={setTrxSearch}
              placeholder="Semua Invoice Sparepart"
              searchPlaceholder="Cari kode / no. nota..."
              emptyText="Invoice sparepart tidak ditemukan."
              loading={sparepartTrxQuery.isFetching}
              allowClear
              clearLabel="Semua Invoice Sparepart"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Sparepart</Label>
            <SearchableSelect
              value={filters.sparepartId ? String(filters.sparepartId) : ''}
              onChange={(val) => onApplyFilters({ sparepartId: val ? Number(val) : null })}
              options={sparepartOptions}
              onSearchChange={setSparepartSearch}
              placeholder="Semua Sparepart"
              searchPlaceholder="Cari kode atau nama sparepart..."
              emptyText="Sparepart tidak ditemukan."
              loading={sparepartsQuery.isFetching}
              allowClear
              clearLabel="Semua Sparepart"
            />
          </div>
        </div>
      )}
    </div>
  );
}
