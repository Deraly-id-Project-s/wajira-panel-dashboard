import { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Activity, ArrowDownLeft, ArrowUpRight, Plus, RotateCcw, Scale, Upload } from 'lucide-react';
import { toast } from 'sonner';
import type { DateRange } from 'react-day-picker';
import type { CashFlowFilterParams, KasHarian, KasHarianListItem } from '@/@types/kas-harian.types';
import type { PaginationMeta } from '@/@types/pagination.types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { SearchPagination } from '@/components/ui/search-pagination';
import { StatsCard } from '@/components/ui/stats-card';
import {
  DateRangeFilter,
  getDefaultLast30DaysRange,
  toIsoDateString,
  validateDateRange,
} from '@/components/ui/date-range-filter';
import DeleteKasHarianDialog from '@/components/features/kas-harian/DeleteKasHarianDialog';
import TogglePaymentStatusDialog from '@/components/features/kas-harian/TogglePaymentStatusDialog';
import { ApproveCashFlowUpdateDialog } from '@/components/features/kas-harian/ApproveCashFlowUpdateDialog';
import KasHarianTable, { KasHarianMonthFilter } from '@/components/features/kas-harian/KasHarianTable';
import { useCompany } from '@/contexts/CompanyContext';
import { useApproveCashFlowUpdate, useKasHarian, useKasHarianStats, useSyncKasHarianPpnData } from '@/hooks/useKasHarian';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import { getApiErrorMessage } from '@/utils/apiErrorHandler';
import {
  exportCashFlow,
  filterKasHarianByMonth,
  getKasHarianPaymentDate,
  sortKasHarianByMonthDescDayAsc,
} from '@/services/cashFlowService';

export const mapManualCashFlow = (item: KasHarian): KasHarianListItem => ({
  id: item.id,
  source: (item.finance_billings ?? []).length > 0 ? 'billing' : 'manual',
  date: getKasHarianPaymentDate(item),
  last_payment_at: item.last_payment_at || item.unit_transaction_billing?.last_payment_at || item.goods_transaction_billing?.last_payment_at || null,
  code: item.code,
  invoiceNumber: item.invoice_number ?? null,
  note: item.note || 'Transaksi kas harian',
  debet: item.cash_position?.debet_idr_total ?? Number(item.debet || item.debet_total || 0),
  debet_usd: item.cash_position?.debet_usd_total ?? Number(item.debet_usd || item.debet_usd_total || 0),
  credit: item.cash_position?.credit_idr_total ?? Number(item.credit || item.credit_total || 0),
  credit_usd: item.cash_position?.credit_usd_total ?? Number(item.credit_usd || item.credit_usd_total || 0),
  remaining_payment: Number(item.remaining_payment ?? 0),
  remaining_payment_usd: Number(item.remaining_payment_usd ?? 0),
  remaining_payment_summary: item.remaining_payment_summary ?? null,
  cash_position: item.cash_position ?? null,
  accountName: item.account ? `${item.account.code ?? '-'} - ${item.account.name ?? '-'}` : '-',
  cashName: item.cash?.description || item.cash?.code || '-',
  cashFlowId: item.id,
  financeBillingId: (item.finance_billings ?? [])[0]?.id,
  goodsTransactionBillingId: item.goods_transaction_billing_id ?? undefined,
  unitTransactionBillingId: item.unit_transaction_billing_id ?? undefined,
  isValid: item.is_valid ?? undefined,
  is_paid: item.is_paid === true || item.is_paid === '1' ? true : item.is_paid === false || item.is_paid === '0' ? false : undefined,
  is_posted: item.is_posted === true || item.is_posted === '1' ? true : item.is_posted === false || item.is_posted === '0' ? false : undefined,
  is_ballanced: (item as any).is_ballanced === true || (item as any).is_ballanced === '1' || item.is_balanced === true || item.is_balanced === '1'
    ? true
    : (item as any).is_ballanced === false || (item as any).is_ballanced === '0' || item.is_balanced === false || item.is_balanced === '0'
    ? false
    : undefined,
  is_balanced: (item as any).is_ballanced === true || (item as any).is_ballanced === '1' || item.is_balanced === true || item.is_balanced === '1'
    ? true
    : (item as any).is_ballanced === false || (item as any).is_ballanced === '0' || item.is_balanced === false || item.is_balanced === '0'
    ? false
    : undefined,
  is_update_request: Boolean(item.is_update_request),
  is_update_approve: Boolean(item.is_update_approve ?? item.is_approve_update),
  flow_type: item.flow_type,
  has_liability: item.has_liability,
  cash_liability: item.cash_liability ?? item.liability_reference ?? null,
  transaction_flows: item.transaction_flows ?? [],
});

export interface KasHarianListViewProps {
  headTitle?: string;
  title?: string;
  subtitle?: string;
  searchAriaLabel?: string;
  errorLabel?: string;
  exportSuccessMessage?: string;
  exportErrorMessage?: string;
  defaultFilters?: Pick<CashFlowFilterParams, 'transaction_of' | 'is_paid' | 'transaction_type' | 'is_posted'>;
  showCreateButton?: boolean;
}

export function KasHarianListView({
  headTitle = 'Transaksi Kas Harian - Wajira Dashboard',
  title = 'Arus Transaksi Kas Harian',
  subtitle = 'Kelola arus transaksi kas harian',
  searchAriaLabel = 'Cari transaksi kas harian',
  errorLabel = 'Gagal memuat data transaksi kas harian',
  exportSuccessMessage = 'Data transaksi kas harian berhasil diexport',
  exportErrorMessage = 'Gagal export data transaksi kas harian',
  defaultFilters,
  showCreateButton = true,
}: KasHarianListViewProps) {
  const router = useRouter();
  const { slug } = router.query;
  const { companyId, isLoading: isCompanyLoading } = useCompany();
  const companyNumber = Number(companyId || 0);
  const { hasPermission } = usePermissionGuard();
  const canCreate = hasPermission('finance:create');
  const canEdit = hasPermission('finance:edit');
  const canDelete = hasPermission('finance:delete');

  const [searchInput, setSearchInput] = useState('');
  const [searchValue, setSearchValue] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [date, setDate] = useState<DateRange | undefined>(() => getDefaultLast30DaysRange());
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isToggleOpen, setIsToggleOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState(false);
  const [selectedItem, setSelectedItem] = useState<KasHarian | null>(null);
  const [approveTarget, setApproveTarget] = useState<KasHarianListItem | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const syncPpnMutation = useSyncKasHarianPpnData();
  const approveUpdateMutation = useApproveCashFlowUpdate();

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearchValue(searchInput.trim());
      setPage(1);
    }, 400);

    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const handleDateChange = (next?: DateRange) => {
    setDate(next);
    setPage(1);
  };

  const handleMonthChange = (nextMonth: string) => {
    setSelectedMonth(nextMonth);
    setPage(1);
  };

  const dateRangeError = useMemo(() => validateDateRange(date), [date]);
  const startDate = dateRangeError ? undefined : toIsoDateString(date?.from);
  const endDate = dateRangeError ? undefined : toIsoDateString(date?.to ?? date?.from);

  const kasHarianQuery = useKasHarian(
    {
      page: 1,
      per_page: 1000,
      company_id: companyNumber || undefined,
      start_date: startDate,
      end_date: endDate,
      ...defaultFilters,
    },
    {
      enabled: !isCompanyLoading && companyNumber > 0,
      refetchInterval: false,
    },
  );

  const kasHarianStatsQuery = useKasHarianStats(
    {
      company_id: companyNumber || undefined,
      start_date: startDate,
      end_date: endDate,
      search: searchValue || undefined,
      month: selectedMonth !== 'all' ? selectedMonth : undefined,
      ...defaultFilters,
    },
    {
      enabled: !isCompanyLoading && companyNumber > 0,
      refetchInterval: false,
    },
  );

  const statsData = kasHarianStatsQuery.data;
  const isStatsLoading = kasHarianStatsQuery.isLoading || isCompanyLoading;
  const isStatsFetching = kasHarianStatsQuery.isFetching;
  const isStatsError = kasHarianStatsQuery.isError;
  const isStatsEmpty = !isStatsLoading && !isStatsError && (statsData?.total_transactions ?? 0) === 0;

  const countTrend = useMemo(
    () => (statsData?.daily_trend ?? []).map((point) => point.count),
    [statsData?.daily_trend],
  );
  const debetTrend = useMemo(
    () => (statsData?.daily_trend ?? []).map((point) => point.debet_total),
    [statsData?.daily_trend],
  );
  const creditTrend = useMemo(
    () => (statsData?.daily_trend ?? []).map((point) => point.credit_total),
    [statsData?.daily_trend],
  );
  const netTrend = useMemo(
    () => (statsData?.daily_trend ?? []).map((point) => point.net_total),
    [statsData?.daily_trend],
  );

  const formatRupiah = (amount: number): string =>
    `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(amount || 0))}`;

  const formatCount = (count: number): string =>
    new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(count || 0);

  const queryError = kasHarianQuery.error;

  const errorMessage = useMemo(() => {
    const error = queryError;
    if (!error || typeof error !== 'object' || !('message' in error)) {
      return errorLabel;
    }

    const message = (error as { message?: unknown }).message;
    return typeof message === 'string' && message.trim().length > 0 ? message : errorLabel;
  }, [errorLabel, queryError]);

  useEffect(() => {
    if (kasHarianQuery.isError) {
      toast.error(errorMessage);
    }
  }, [errorMessage, kasHarianQuery.isError]);

  const mergedData = useMemo(() => {
    const rawItems = (kasHarianQuery.data?.data ?? []).map(mapManualCashFlow);
    const monthFiltered = filterKasHarianByMonth(rawItems, selectedMonth);

    return monthFiltered
      .filter((item) => {
        if (!searchValue) return true;
        const query = searchValue.toLowerCase();
        return [item.code, item.invoiceNumber ?? '', item.note, item.accountName, item.cashName ?? ''].some((value) => value.toLowerCase().includes(query));
      })
      .sort((a, b) => sortKasHarianByMonthDescDayAsc(a, b, 'desc'));
  }, [kasHarianQuery.data?.data, searchValue, selectedMonth]);

  const paginatedData = useMemo(() => {
    const start = (page - 1) * perPage;
    return mergedData.slice(start, start + perPage);
  }, [mergedData, page, perPage]);

  const meta: PaginationMeta = useMemo(() => {
    const total = mergedData.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    return {
      currentPage: Math.min(page, lastPage),
      perPage,
      total,
      lastPage,
    };
  }, [mergedData.length, page, perPage]);

  useEffect(() => {
    if (page > meta.lastPage) {
      setPage(meta.lastPage || 1);
    }
  }, [meta.lastPage, page]);

  const isFetching = kasHarianQuery.isFetching;
  const isLoading = kasHarianQuery.isLoading || isCompanyLoading;
  const isError = kasHarianQuery.isError;

  const handleEdit = (item: KasHarianListItem) => {
    const targetId = item.cashFlowId || item.id;
    if (!targetId || typeof slug !== 'string') return;
    void router.push(`/dashboard/${slug}/finance/transaksi-kas-harian/${targetId}/edit`);
  };

  const handleDelete = (item: KasHarianListItem) => {
    const manualItem = (kasHarianQuery.data?.data ?? []).find((cashFlow) => cashFlow.id === item.cashFlowId);
    if (!manualItem) return;
    setSelectedItem(manualItem);
    setIsDeleteOpen(true);
  };

  const handleToggleStatus = (item: KasHarianListItem) => {
    const manualItem = (kasHarianQuery.data?.data ?? []).find((cashFlow) => cashFlow.id === item.cashFlowId);
    if (!manualItem) return;
    setSelectedItem(manualItem);
    setTargetStatus(!manualItem.is_paid);
    setIsToggleOpen(true);
  };

  const handleSyncPpnData = async (item: KasHarianListItem) => {
    if (!item.cashFlowId || syncPpnMutation.isPending) return;

    try {
      await syncPpnMutation.mutateAsync(item.cashFlowId);
      toast.success('Data PPN berhasil disinkronkan');
    } catch (error) {
      toast.error(getApiErrorMessage(error) || 'Gagal menyinkronkan data PPN');
    }
  };

  const pushTo = (item: KasHarianListItem) => {
    const targetId = item.cashFlowId || item.id;
    if (!targetId) return;
    void router.push(`/dashboard/${slug}/finance/transaksi-kas-harian/${targetId}?source=${item.source}`);
  };

  const handleExport = async () => {
    if (!companyNumber) {
      toast.error('Pilih perusahaan terlebih dahulu');
      return;
    }

    setIsExporting(true);
    try {
      await exportCashFlow({
        company_id: companyNumber,
        search: (searchInput.trim() || searchValue) || undefined,
        start_date: startDate,
        end_date: endDate || (date?.from ? startDate : undefined),
        month: selectedMonth !== 'all' ? selectedMonth : undefined,
        sort_by: 'date',
        sort_order: 'desc',
        ...defaultFilters,
      });
      toast.success(exportSuccessMessage);
    } catch (error: any) {
      toast.error(error?.message || exportErrorMessage);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <DashboardLayout>
      <Head>
        <title>{headTitle}</title>
      </Head>

      <div className="space-y-6">
        <PageHeader
          title={title}
          subtitle={subtitle}
          actions={
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={handleExport}
                disabled={isLoading || isFetching || isExporting}
                className="w-full sm:w-auto"
              >
                <Upload className="mr-2 h-4 w-4" />
                {isExporting ? 'Mengekspor...' : 'Ekspor'}
              </Button>
            </div>
          }
        />

        {isStatsError ? (
          <div className="flex flex-col gap-3 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:flex-row sm:items-center sm:justify-between">
            <span>Ringkasan statistik kas harian belum dapat dimuat. Periksa koneksi Anda lalu coba lagi.</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void kasHarianStatsQuery.refetch()}
              className="border-rose-200 bg-white text-rose-700 hover:bg-rose-100"
            >
              <RotateCcw className="mr-2 h-3.5 w-3.5" />
              Muat Ulang
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatsCard
              title="Total Transaksi"
              value={formatCount(statsData?.total_transactions ?? 0)}
              unitLabel={`${formatCount(statsData?.paid_count ?? 0)} lunas`}
              icon={<Activity className="h-5 w-5" />}
              iconContainerClassName="bg-blue-50 text-blue-600"
              deltaPct={statsData?.comparison?.transactions_change_pct ?? null}
              sparklineData={countTrend}
              sparklineColor="#2563eb"
              sparklineName="Transaksi"
              isLoading={isStatsLoading || isStatsFetching}
              isEmpty={isStatsEmpty}
            />
            <StatsCard
              title="Total Kas Masuk"
              value={formatRupiah(statsData?.total_debet ?? 0)}
              unitLabel="akumulasi debet"
              icon={<ArrowDownLeft className="h-5 w-5" />}
              iconContainerClassName="bg-emerald-50 text-emerald-600"
              deltaPct={statsData?.comparison?.debet_change_pct ?? null}
              sparklineData={debetTrend}
              sparklineColor="#16a34a"
              sparklineName="Kas Masuk"
              isLoading={isStatsLoading || isStatsFetching}
              isEmpty={isStatsEmpty}
            />
            <StatsCard
              title="Total Kas Keluar"
              value={formatRupiah(statsData?.total_credit ?? 0)}
              unitLabel="akumulasi kredit"
              icon={<ArrowUpRight className="h-5 w-5" />}
              iconContainerClassName="bg-rose-50 text-[#ed333b]"
              deltaPct={statsData?.comparison?.credit_change_pct ?? null}
              sparklineData={creditTrend}
              sparklineColor="#ed333b"
              sparklineName="Kas Keluar"
              isLoading={isStatsLoading || isStatsFetching}
              isEmpty={isStatsEmpty}
            />
            <StatsCard
              title="Selisih Bersih"
              value={formatRupiah(statsData?.net_balance ?? 0)}
              unitLabel="masuk - keluar"
              icon={<Scale className="h-5 w-5" />}
              iconContainerClassName="bg-amber-50 text-amber-600"
              sparklineData={netTrend}
              sparklineColor="#f59e0b"
              sparklineName="Selisih Bersih"
              isLoading={isStatsLoading || isStatsFetching}
              isEmpty={isStatsEmpty}
            />
          </div>
        )}

        <SearchPagination
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Search here"
          searchAriaLabel={searchAriaLabel}
          filters={
            <div className="flex flex-col lg:flex-row items-stretch lg:items-start gap-2">
              <DateRangeFilter
                value={date}
                onChange={handleDateChange}
                onReset={() => handleDateChange(undefined)}
                placeholder="Pilih rentang tanggal"
              />
              <KasHarianMonthFilter
                value={selectedMonth}
                onChange={handleMonthChange}
              />
            </div>
          }
          page={page}
          perPage={perPage}
          total={meta.total}
          lastPage={meta.lastPage}
          onPageChange={setPage}
          onPerPageChange={(value) => {
            setPerPage(value);
            setPage(1);
          }}
          actions={
            showCreateButton && canCreate ? (
              <Button type="button" onClick={() => void router.push(`/dashboard/${slug}/finance/transaksi-kas-harian/create`)} className="w-full sm:w-auto btn-primary">
                <Plus className="mr-2 h-4 w-4" />
                Tambah Data
              </Button>
            ) : null
          }
        >
          <KasHarianTable
            data={paginatedData}
            meta={meta}
            hasNextPage={page < meta.lastPage}
            onSyncTransactionFlow={(item) => {
              if (!item.cashFlowId || !item.is_update_request || item.is_update_approve) return;
              setApproveTarget(item);
            }}
            isLoading={isLoading}
            isFetching={isFetching}
            isError={isError}
            errorMessage={errorMessage}
            onRetry={() => {
              void kasHarianQuery.refetch();
            }}
            onView={pushTo}
            onPay={pushTo}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onSyncPpnData={(item) => void handleSyncPpnData(item)}
            onToggleStatus={handleToggleStatus}
            canEdit={canEdit}
            canDelete={canDelete}
            selectedMonth={selectedMonth}
            onMonthChange={handleMonthChange}
          />
        </SearchPagination>
      </div>

      <DeleteKasHarianDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen} data={selectedItem} />
      <TogglePaymentStatusDialog open={isToggleOpen} onOpenChange={setIsToggleOpen} data={selectedItem} targetStatus={targetStatus} />
      <ApproveCashFlowUpdateDialog
        open={approveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setApproveTarget(null);
        }}
        cashFlowId={approveTarget?.cashFlowId ?? approveTarget?.id}
        code={approveTarget?.code}
        currentAmounts={
          approveTarget
            ? {
                debetIdr: approveTarget.cash_position?.debet_idr_total ?? approveTarget.debet,
                creditIdr: approveTarget.cash_position?.credit_idr_total ?? approveTarget.credit,
                debetUsd: approveTarget.cash_position?.debet_usd_total ?? approveTarget.debet_usd,
                creditUsd: approveTarget.cash_position?.credit_usd_total ?? approveTarget.credit_usd,
              }
            : undefined
        }
        transactionFlows={approveTarget?.transaction_flows}
        isPending={approveUpdateMutation.isPending}
        onConfirm={async () => {
          if (!approveTarget?.cashFlowId || approveUpdateMutation.isPending) return;
          try {
            await approveUpdateMutation.mutateAsync({
              id: approveTarget.cashFlowId,
              isUpdateApprove: true,
            });
            toast.success('Perubahan data kas harian berhasil disetujui');
            setApproveTarget(null);
          } catch (error) {
            toast.error(getApiErrorMessage(error) || 'Gagal menyetujui perubahan data kas harian');
          }
        }}
      />
    </DashboardLayout>
  );
}
