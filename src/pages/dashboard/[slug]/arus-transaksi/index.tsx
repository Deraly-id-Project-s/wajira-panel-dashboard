'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import type { DateRange } from 'react-day-picker';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import {
    DateRangeFilter,
    getDefaultLast30DaysRange,
    toIsoDateString,
    validateDateRange,
} from '@/components/ui/date-range-filter';
import { PageHeader } from '@/components/ui/page-header';
import { SearchPagination } from '@/components/ui/search-pagination';
import { StatsCard } from '@/components/ui/stats-card';
import { useExportTransactions, useTransactions, useTransactionStats } from '@/hooks/useTransaction';
import { useCompany } from '@/contexts/CompanyContext';
import { TransactionTable } from '@/components/features/transaction/TransactionTable';
import { DeleteTransactionDialog } from '@/components/features/transaction/DeleteTransactionDialog';
import { Activity, ArrowUpRight, BarChart3, Plus, RotateCcw, Upload, Wallet } from 'lucide-react';
import { Transaction } from '@/@types/transaction.types';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import { LoadingState } from '@/components/ui/loading-state';
import { toast } from 'sonner';

const formatRupiah = (amount: number): string =>
    `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(amount || 0))}`;

const formatCount = (count: number): string =>
    new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(count || 0);

// This page implements the List view
export default function TransactionListPage() {
    const router = useRouter();
    const { slug } = router.query;
    const { companyId } = useCompany();
    const safeCompanyId = companyId || '1'; // Fallback to "1" for PT Wajira Morindo
    const basePath = slug ? `/dashboard/${slug}/arus-transaksi` : '/arus-transaksi';

    // Local State
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(25);
    const [localSearch, setLocalSearch] = useState('');
    const [dateRange, setDateRange] = useState<DateRange | undefined>(() => getDefaultLast30DaysRange());

    const dateRangeError = useMemo(() => validateDateRange(dateRange), [dateRange]);
    const startDate = dateRangeError ? undefined : toIsoDateString(dateRange?.from);
    const endDate = dateRangeError ? undefined : toIsoDateString(dateRange?.to ?? dateRange?.from);

    const { hasPermission } = usePermissionGuard();
    const canCreate = hasPermission('transaction:create');
    const canEdit = hasPermission('transaction:edit');
    const canDelete = hasPermission('transaction:delete');

    // Query Hooks
    const { data, isLoading: isListLoading, isFetching: isListFetching } = useTransactions(
        safeCompanyId,
        page,
        limit,
        localSearch,
        startDate,
        endDate,
    );
    const {
        data: statsData,
        isLoading: isStatsLoading,
        isFetching: isStatsFetching,
        isError: isStatsError,
        refetch: refetchStats,
    } = useTransactionStats(safeCompanyId, localSearch, startDate, endDate);
    const exportMutation = useExportTransactions();

    // Dialog State
    const [openDelete, setOpenDelete] = useState(false);
    const [selectedTrx, setSelectedTrx] = useState<Transaction | null>(null);

    const countTrend = useMemo(
        () => (statsData?.daily_trend ?? []).map((point) => point.count),
        [statsData?.daily_trend],
    );

    const valueTrend = useMemo(
        () => (statsData?.daily_trend ?? []).map((point) => point.total_value),
        [statsData?.daily_trend],
    );

    const isStatsEmpty = !isStatsLoading && !isStatsError && (statsData?.total_transactions ?? 0) === 0;

    // Handlers
    const handleDateRangeChange = (nextRange: DateRange | undefined) => {
        setDateRange(nextRange);
        setPage(1);
    };

    const handleEdit = (trx: Transaction) => {
        if (trx.is_lock || trx.isLock) {
            toast.warning('Data transaksi terkunci dan tidak dapat diubah');
            return;
        }
        router.push(`${basePath}/${trx.id}/edit`);
    };

    const handleDelete = (trx: Transaction) => {
        if (trx.is_lock || trx.isLock) {
            toast.warning('Data transaksi terkunci dan tidak dapat dihapus');
            return;
        }
        setSelectedTrx(trx);
        setOpenDelete(true);
    };

    const handleExport = async () => {
        if (dateRangeError) {
            toast.error(dateRangeError);
            return;
        }
        if (!data?.total) {
            toast.error('Tidak ada data untuk diekspor');
            return;
        }

        try {
            await exportMutation.mutateAsync({
                companyId: safeCompanyId,
                search: localSearch.trim() || undefined,
                startDate,
                endDate,
            });
            toast.success('Data arus transaksi berhasil diekspor');
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Gagal mengekspor data arus transaksi');
        }
    };

    return (
        <DashboardLayout>
            <div className="space-y-6">
                <PageHeader
                    title="Arus Transaksi Operasional"
                    subtitle="Kelola dan pantau ringkasan arus transaksi operasional perusahaan"
                />

                <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs">
                    <DateRangeFilter
                        value={dateRange}
                        onChange={handleDateRangeChange}
                        onReset={() => handleDateRangeChange(undefined)}
                        placeholder="Pilih rentang tanggal"
                    />
                </div>

                {isStatsError ? (
                    <div className="flex flex-col gap-3 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:flex-row sm:items-center sm:justify-between">
                        <span>Ringkasan statistik arus transaksi belum dapat dimuat. Periksa koneksi Anda lalu coba lagi.</span>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void refetchStats()}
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
                            unitLabel="transaksi"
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
                            title="Total Nilai"
                            value={formatRupiah(statsData?.total_value ?? 0)}
                            unitLabel="akumulasi arus"
                            icon={<Wallet className="h-5 w-5" />}
                            iconContainerClassName="bg-rose-50 text-[#ed333b]"
                            deltaPct={statsData?.comparison?.value_change_pct ?? null}
                            sparklineData={valueTrend}
                            sparklineColor="#ed333b"
                            sparklineName="Total Nilai"
                            isLoading={isStatsLoading || isStatsFetching}
                            isEmpty={isStatsEmpty}
                        />
                        <StatsCard
                            title="Rata-Rata Nilai"
                            value={formatRupiah(statsData?.average_value ?? 0)}
                            unitLabel="per transaksi"
                            icon={<BarChart3 className="h-5 w-5" />}
                            iconContainerClassName="bg-amber-50 text-amber-600"
                            sparklineData={valueTrend}
                            sparklineColor="#f59e0b"
                            sparklineName="Nilai Harian"
                            isLoading={isStatsLoading || isStatsFetching}
                            isEmpty={isStatsEmpty}
                        />
                        <StatsCard
                            title="Transaksi Tertinggi"
                            value={formatRupiah(statsData?.highest_value ?? 0)}
                            unitLabel="nilai maksimum"
                            icon={<ArrowUpRight className="h-5 w-5" />}
                            iconContainerClassName="bg-emerald-50 text-emerald-600"
                            sparklineData={valueTrend}
                            sparklineColor="#16a34a"
                            sparklineName="Nilai Harian"
                            isLoading={isStatsLoading || isStatsFetching}
                            isEmpty={isStatsEmpty}
                        />
                    </div>
                )}

                <SearchPagination
                    searchValue={localSearch}
                    onSearchChange={(val) => {
                        setLocalSearch(val);
                        setPage(1);
                    }}
                    searchPlaceholder="Cari keterangan atau kode transaksi..."
                    page={page}
                    perPage={limit}
                    total={data?.total ?? 0}
                    lastPage={Math.max(1, Math.ceil((data?.total ?? 0) / limit))}
                    onPageChange={setPage}
                    onPerPageChange={(v) => {
                        setLimit(v);
                        setPage(1);
                    }}
                    actions={
                        <>
                            <Button
                                type="button"
                                onClick={handleExport}
                                variant="outline"
                                className="w-full sm:w-auto"
                                disabled={isListLoading || exportMutation.isPending}
                            >
                                <Upload className="mr-2 h-4 w-4" />
                                {exportMutation.isPending ? 'Mengekspor...' : 'Ekspor'}
                            </Button>

                            {canCreate && (
                                <Button onClick={() => router.push(`${basePath}/create`)} className="btn-primary-orange!">
                                    <Plus className="mr-2 h-4 w-4" />
                                    Tambah Data
                                </Button>
                            )}
                        </>
                    }
                >
                    {isListLoading || isListFetching ? (
                        <LoadingState variant="page" />
                    ) : (data?.data?.length ?? 0) === 0 ? (
                        <div className="rounded-md border border-slate-200 bg-white p-8 text-center">
                            <p className="text-sm font-medium text-slate-700">
                                Tidak ada data arus transaksi pada periode yang dipilih.
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                                Coba ubah rentang tanggal atau kata kunci pencarian.
                            </p>
                        </div>
                    ) : (
                        <TransactionTable data={data?.data || []} onEdit={handleEdit} onDelete={handleDelete} canEdit={canEdit} canDelete={canDelete} />
                    )}
                </SearchPagination>

                {/* DELETE DIALOG */}
                <DeleteTransactionDialog open={openDelete} onOpenChange={setOpenDelete} transaction={selectedTrx} companyId={safeCompanyId} />
            </div>
        </DashboardLayout>
    );
}
