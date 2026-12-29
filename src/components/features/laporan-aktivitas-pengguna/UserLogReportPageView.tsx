import React, { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  Activity,
  Download,
  Eye,
  MoreHorizontal,
  RotateCcw,
} from 'lucide-react';
import type { DateRange } from 'react-day-picker';
import type { UserLogItem, UserLogReportParams } from '@/@types/user-log.types';
import { useCompany } from '@/contexts/CompanyContext';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import {
  useExportUserLogReports,
  useUserLogReports,
} from '@/hooks/report/useUserLogReport';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import BaseTable, { type ColumnDef } from '@/components/ui/base-table';
import { Button } from '@/components/ui/button';
import { CopyBox } from '@/components/ui/copy-box';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FormatDate } from '@/components/ui/format-date';
import { PageHeader } from '@/components/ui/page-header';
import { SearchPagination } from '@/components/ui/search-pagination';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TextTruncate } from '@/components/ui/text-truncate';
import { UserLogDetailDialog } from './UserLogDetailDialog';
import {
  USER_LOG_ACTION_OPTIONS,
  USER_LOG_STATE_OPTIONS,
  USER_LOG_TYPE_OPTIONS,
  UserLogActionBadge,
  UserLogStateBadge,
  UserLogTypeBadge,
} from './user-log.utils';

const ALL_FILTER_VALUE = '__all__';

export function UserLogReportPageView() {
  const { companyId } = useCompany();
  const { hasPermission } = usePermissionGuard();

  const canViewDetail = hasPermission('user-log-report:view');
  const canExport = hasPermission('user-log-report:export');

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [typeFilter, setTypeFilter] = useState<string>(ALL_FILTER_VALUE);
  const [actionFilter, setActionFilter] = useState<string>(ALL_FILTER_VALUE);
  const [stateFilter, setStateFilter] = useState<string>(ALL_FILTER_VALUE);
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [sortBy, setSortBy] = useState<string>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [selectedLog, setSelectedLog] = useState<UserLogItem | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const queryParams = useMemo<UserLogReportParams>(() => {
    return {
      page,
      per_page: perPage,
      search: debouncedSearch.trim() || undefined,
      type: typeFilter !== ALL_FILTER_VALUE ? typeFilter : undefined,
      action: actionFilter !== ALL_FILTER_VALUE ? actionFilter : undefined,
      state: stateFilter !== ALL_FILTER_VALUE ? stateFilter : undefined,
      start_date: dateRange?.from ? format(dateRange.from, 'yyyy-MM-dd') : undefined,
      end_date: dateRange?.to
        ? format(dateRange.to, 'yyyy-MM-dd')
        : dateRange?.from
          ? format(dateRange.from, 'yyyy-MM-dd')
          : undefined,
      sort_by: sortBy,
      sort_order: sortOrder,
      company_id: companyId ?? undefined,
    };
  }, [
    actionFilter,
    companyId,
    dateRange,
    debouncedSearch,
    page,
    perPage,
    sortBy,
    sortOrder,
    stateFilter,
    typeFilter,
  ]);

  const { data, isLoading, isFetching, refetch } = useUserLogReports(queryParams);
  const exportMutation = useExportUserLogReports();

  const items = data?.data ?? [];
  const meta = data?.meta;

  const hasActiveFilters =
    Boolean(search.trim()) ||
    typeFilter !== ALL_FILTER_VALUE ||
    actionFilter !== ALL_FILTER_VALUE ||
    stateFilter !== ALL_FILTER_VALUE ||
    Boolean(dateRange?.from);

  const handleResetFilters = () => {
    setSearch('');
    setTypeFilter(ALL_FILTER_VALUE);
    setActionFilter(ALL_FILTER_VALUE);
    setStateFilter(ALL_FILTER_VALUE);
    setDateRange(undefined);
    setPage(1);
  };

  const handleSortChange = (columnKey: string) => {
    if (sortBy === columnKey) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(columnKey);
      setSortOrder('desc');
    }
    setPage(1);
  };

  const handleOpenDetail = (item: UserLogItem) => {
    setSelectedLog(item);
    setDetailOpen(true);
  };

  const handleExport = () => {
    exportMutation.mutate({
      ...queryParams,
      page: undefined,
      per_page: undefined,
    });
  };

  const columns = useMemo<ColumnDef<UserLogItem>[]>(() => {
    const cols: ColumnDef<UserLogItem>[] = [
      {
        header: 'Waktu',
        sortable: true,
        sortKey: 'created_at',
        cell: (item) => (
          <FormatDate
            value={item.created_at}
            includeTime
            className="whitespace-nowrap text-xs text-slate-700"
          />
        ),
      },
      {
        header: 'Pengguna',
        sortable: true,
        sortKey: 'email',
        cell: (item) => (
          <div className="space-y-1">
            <div className="text-sm font-medium text-slate-900">
              {item.user?.name || '-'}
            </div>
            {item.email ? (
              <CopyBox text={item.email} className="text-xs" />
            ) : (
              <span className="text-xs text-slate-400">-</span>
            )}
          </div>
        ),
      },
      {
        header: 'Tipe',
        sortable: true,
        sortKey: 'type',
        cell: (item) => <UserLogTypeBadge type={item.type} />,
      },
      {
        header: 'Aksi',
        sortable: true,
        sortKey: 'action',
        cell: (item) => <UserLogActionBadge action={item.action} />,
      },
      {
        header: 'Status',
        sortable: true,
        sortKey: 'state',
        cell: (item) => <UserLogStateBadge state={item.state} />,
      },
      {
        header: 'Pesan Aktivitas',
        cell: (item) => (
          <div className="max-w-md text-sm text-slate-700">
            <TextTruncate text={item.message || '-'} maxLength={90} />
          </div>
        ),
      },
    ];

    if (canViewDetail) {
      cols.push({
        header: 'Aksi',
        className: 'w-[72px] text-right',
        cell: (item) => (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label={`Menu aksi log #${item.id}`}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleOpenDetail(item)}>
                  <Eye className="mr-2 h-4 w-4" />
                  Lihat Detail
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
      });
    }

    return cols;
  }, [canViewDetail]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: 'Laporan' },
            { label: 'Laporan Aktivitas Pengguna' },
          ]}
          title="Laporan Aktivitas Pengguna"
          subtitle={
            <span className="inline-flex items-center gap-1.5 text-sm text-slate-500">
              Pantau riwayat aktivitas autentikasi, perubahan data, dan sistem secara real-time
            </span>
          }
          actions={
            canExport ? (
              <Button
                variant="outline"
                onClick={handleExport}
                disabled={exportMutation.isPending}
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                {exportMutation.isPending ? 'Mengekspor...' : 'Export Excel'}
              </Button>
            ) : undefined
          }
        />

        <SearchPagination
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Cari email atau pesan aktivitas..."
          searchAriaLabel="Cari laporan aktivitas pengguna"
          page={meta?.current_page ?? page}
          perPage={meta?.per_page ?? perPage}
          total={meta?.total ?? 0}
          lastPage={meta?.last_page ?? 1}
          from={meta?.from ?? undefined}
          to={meta?.to ?? undefined}
          onPageChange={setPage}
          onPerPageChange={(nextPerPage) => {
            setPerPage(nextPerPage);
            setPage(1);
          }}
          filters={
            <div className="flex flex-wrap items-center gap-2">
              <DatePickerWithRange
                date={dateRange}
                onChange={(range) => {
                  setDateRange(range);
                  setPage(1);
                }}
                enablePeriodFilter
                placeholder="Filter tanggal..."
              />

              <Select
                value={typeFilter}
                onValueChange={(value) => {
                  setTypeFilter(value);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-[140px] bg-white">
                  <SelectValue placeholder="Semua Tipe" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_FILTER_VALUE}>Semua Tipe</SelectItem>
                  {USER_LOG_TYPE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={actionFilter}
                onValueChange={(value) => {
                  setActionFilter(value);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-[145px] bg-white">
                  <SelectValue placeholder="Semua Aksi" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_FILTER_VALUE}>Semua Aksi</SelectItem>
                  {USER_LOG_ACTION_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={stateFilter}
                onValueChange={(value) => {
                  setStateFilter(value);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-[155px] bg-white">
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_FILTER_VALUE}>Semua Status</SelectItem>
                  {USER_LOG_STATE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="gap-1.5 text-slate-600"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </Button>
              ) : null}
            </div>
          }
        >
          <BaseTable
            data={items}
            columns={columns}
            keyExtractor={(item) => item.id}
            isLoading={isLoading}
            emptyMessage="Belum ada data aktivitas pengguna yang sesuai dengan filter."
            sortBy={sortBy}
            sortDirection={sortOrder}
            onSortChange={handleSortChange}
            showRefresh
            onRefresh={() => {
              void refetch();
            }}
            isRefreshing={isFetching && !isLoading}
          />
        </SearchPagination>

        <UserLogDetailDialog
          logId={selectedLog?.id ?? null}
          initialItem={selectedLog}
          open={detailOpen}
          onOpenChange={setDetailOpen}
        />
      </div>
    </DashboardLayout>
  );
}
