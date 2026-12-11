import { useEffect, useState } from 'react';
import type { DateRange } from 'react-day-picker';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import { SearchPagination } from '@/components/ui/search-pagination';
import DataPiutangTable from '@/components/features/data-piutang/DataPiutangTable';
import { LiabilityReportFilters, type PostedStatusFilter } from '@/components/features/data-hutang/LiabilityReportFilters';
import type { LiabilityStatusFilter } from '@/services/liability.service';
import { useDataPiutang } from '@/hooks/useDataPiutang';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import { LoadingState } from '@/components/ui/loading-state';

export default function DataPiutangPage() {
    const { hasPermission } = usePermissionGuard();
    const canCreate = hasPermission('finance:create');
    const canEdit = hasPermission('finance:edit');
    const canDelete = hasPermission('finance:delete');
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("")
    const [currentPage, setCurrentPage] = useState(1)
    const [perPage, setPerPage] = useState(25)
    const [date, setDate] = useState<DateRange | undefined>()
    const [liabilityStatus, setLiabilityStatus] = useState<LiabilityStatusFilter>('unpaid')
    const [postedStatus, setPostedStatus] = useState<PostedStatusFilter>('all')

    useEffect(() => {
        const timeout = setTimeout(() => {
            setDebouncedSearch(search.trim())
            setCurrentPage(1)
        }, 500)

        return () => clearTimeout(timeout)
    }, [search])

    const handleDateChange = (next?: DateRange) => {
        setDate(next)
        setCurrentPage(1)
    }

    const query = useDataPiutang({
        page: currentPage,
        perPage,
        search: debouncedSearch || undefined,
        start_date: date?.from ? date.from.toISOString().split('T')[0] : undefined,
        end_date: date?.to ? date.to.toISOString().split('T')[0] : undefined,
        liability_status: liabilityStatus,
        is_posted: postedStatus === 'all' ? undefined : postedStatus === 'true',
    })

    const errorMessage = query.error instanceof Error ? query.error.message : query.error ? "Gagal mengambil data piutang" : null

    return (
        <DashboardLayout>
            <div className="space-y-6">

                <PageHeader
                    title="Data Piutang"
                    subtitle="Kelola data pembayaran piutang"
                    actions={
                        query.isFetching ? (
                            <span className="inline-flex items-center gap-2 text-sm text-slate-500">
                                <LoadingState variant="inline" text={null} />
                                Memuat data...
                            </span>
                        ) : null
                    }
                />

                <SearchPagination
                    searchValue={search}
                    onSearchChange={setSearch}
                    searchPlaceholder="Search here"
                    searchAriaLabel="Cari data piutang"
                    filters={
                        <LiabilityReportFilters
                            date={date}
                            onDateChange={handleDateChange}
                            liabilityStatus={liabilityStatus}
                            onLiabilityStatusChange={(val) => {
                                setLiabilityStatus(val)
                                setCurrentPage(1)
                            }}
                            postedStatus={postedStatus}
                            onPostedStatusChange={(val) => {
                                setPostedStatus(val)
                                setCurrentPage(1)
                            }}
                        />
                    }
                    page={currentPage}
                    perPage={perPage}
                    total={query.data?.meta.total ?? 0}
                    lastPage={query.data?.meta.lastPage ?? 1}
                    onPageChange={setCurrentPage}
                    onPerPageChange={(value) => {
                        setPerPage(value)
                        setCurrentPage(1)
                    }}
                >
                    <DataPiutangTable
                        data={query.data?.data ?? []}
                        meta={query.data?.meta ?? null}
                        loading={query.isLoading || query.isFetching}
                        error={errorMessage}
                        onRetry={() => query.refetch()}
                    />
                </SearchPagination>
            </div>
        </DashboardLayout>
    )
}