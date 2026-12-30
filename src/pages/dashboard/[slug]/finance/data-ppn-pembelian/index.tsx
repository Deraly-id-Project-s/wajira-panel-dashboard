import { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import type { PPNPembelian } from '@/@types/ppn.types';
import PPNPembelianFormDialog from '@/components/features/ppn-pembelian/PPNPembelianFormDialog';
import PPNPembelianTable from '@/components/features/ppn-pembelian/PPNPembelianTable';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { SearchPagination } from '@/components/ui/search-pagination';
import { usePPNPembelian } from '@/hooks/usePPN';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import type { DateRange } from 'react-day-picker';
import { format } from 'date-fns';

export default function DataPPNPembelianPage() {
  const { hasPermission } = usePermissionGuard();
  const canCreate = hasPermission('finance:create');
  const canEdit = hasPermission('finance:edit');
  const canDelete = hasPermission('finance:delete');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [perPage, setPerPage] = useState(25);
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('buy_date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [selected, setSelected] = useState<PPNPembelian | null>(null);
  const [openForm, setOpenForm] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);

    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const query = useMemo(
    () => ({
      page,
      per_page: perPage,
      search: search || undefined,
      start_date: dateRange?.from ? format(dateRange.from, 'yyyy-MM-dd') : undefined,
      end_date: dateRange?.to ? format(dateRange.to, 'yyyy-MM-dd') : undefined,
      sort_by: sortBy,
      sort_direction: sortDirection,
    }),
    [page, perPage, search, dateRange, sortBy, sortDirection],
  );

  const { data, isLoading, isFetching, isError, error, refetch } = usePPNPembelian(query);

  const errorMessage = useMemo(() => {
    if (!error || typeof error !== 'object' || !('message' in error)) {
      return 'Gagal memuat data PPN pembelian';
    }

    const message = (error as { message?: unknown }).message;
    return typeof message === 'string' && message.trim().length > 0 ? message : 'Gagal memuat data PPN pembelian';
  }, [error]);

  useEffect(() => {
    if (isError) {
      toast.error(errorMessage);
    }
  }, [errorMessage, isError]);

  const meta = data?.meta ?? {
    currentPage: page,
    perPage,
    total: 0,
    lastPage: 1,
  };

  useEffect(() => {
    if (data?.isTotalExact && page > data.meta.lastPage) {
      setPage(data.meta.lastPage || 1);
    }
  }, [data?.isTotalExact, data?.meta.lastPage, page]);

  return (
    <DashboardLayout>
      <Head>
        <title>Data PPN Pembelian - Wajira Dashboard</title>
      </Head>

      <div className="space-y-6">
        <PageHeader
          title="Data PPN Pembelian"
          subtitle="Kelola dan lacak semua data PPN pembelian unit langsung dari report backend."
        />

        <SearchPagination
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Search here"
          page={meta.currentPage}
          perPage={meta.perPage}
          total={data?.isTotalExact ? meta.total : (data?.hasNextPage ? (meta.currentPage * meta.perPage) + 1 : meta.currentPage * meta.perPage)}
          lastPage={data?.isTotalExact ? meta.lastPage : (data?.hasNextPage ? meta.currentPage + 1 : meta.currentPage)}
          onPageChange={setPage}
          onPerPageChange={(value) => {
            setPerPage(value);
            setPage(1);
          }}
          filters={
            <div className="flex items-center gap-2 flex-wrap">
              <DatePickerWithRange
                className="w-[240px]"
                date={dateRange}
                onChange={(range) => {
                  setDateRange(range);
                  setPage(1);
                }}
              />
              {(searchInput || dateRange) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-9 px-3 rounded-md text-slate-500 hover:text-red-500 hover:bg-red-50 border border-slate-200 gap-1.5 text-xs font-medium"
                  onClick={() => {
                    setSearchInput('');
                    setSearch('');
                    setDateRange(undefined);
                    setPage(1);
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                  Reset Filter
                </Button>
              )}
            </div>
          }
        >
          <PPNPembelianTable
            data={data?.data ?? []}
            meta={meta}
            sortBy={sortBy}
            sortDirection={sortDirection}
            hasNextPage={data?.hasNextPage ?? false}
            isTotalExact={data?.isTotalExact ?? false}
            isLoading={isLoading}
            isFetching={isFetching}
            isError={isError}
            errorMessage={errorMessage}
            onRetry={() => void refetch()}
            onPageChange={setPage}
            onSortChange={(nextSortBy) => {
              setPage(1);
              if (nextSortBy === sortBy) {
                setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
                return;
              }

              setSortBy(nextSortBy);
              setSortDirection('asc');
            }}
            onEdit={(item) => {
              setSelected(item);
              setOpenForm(true);
            }}
          />
        </SearchPagination>

        <PPNPembelianFormDialog
          open={openForm}
          onClose={() => {
            setOpenForm(false);
            setSelected(null);
          }}
          initialData={selected}
        />
      </div>
    </DashboardLayout>
  );
}
