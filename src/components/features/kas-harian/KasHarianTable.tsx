import { useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import type { KasHarianListItem } from '@/@types/kas-harian.types';
import type { PaginationMeta } from '@/@types/pagination.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { MoreVertical, Info, CheckCircle, CheckCircle2, ShieldCheck, ShieldAlert, Clock, Scale, RefreshCw } from 'lucide-react';
import { formatDate } from '@/components/ui/format-date';
import { CopyBox } from '@/components/ui/copy-box';
import { TextTruncate } from '@/components/ui/text-truncate';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import BaseTable, { ColumnDef, TableSummaryFooterRow, type TableSummaryCell } from '@/components/ui/base-table';
import {
  KAS_HARIAN_MONTHS,
  filterKasHarianByMonth,
  isKasHarianMarkPaidBlocked,
  sortKasHarianByMonthDescDayAsc,
} from '@/services/cashFlowService';

export { KAS_HARIAN_MONTHS, filterKasHarianByMonth, sortKasHarianByMonthDescDayAsc };

export interface KasHarianMonthFilterProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  disabled?: boolean;
}

export function KasHarianMonthFilter({
  value,
  onChange,
  className,
  disabled = false,
}: KasHarianMonthFilterProps) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger
        className={cn('w-full sm:w-[160px] bg-white cursor-pointer h-9 text-xs sm:text-sm border-slate-300', className)}
        aria-label="Filter Bulan"
      >
        <SelectValue placeholder="Pilih Bulan" />
      </SelectTrigger>
      <SelectContent>
        {KAS_HARIAN_MONTHS.map((month) => (
          <SelectItem key={month.value} value={month.value}>
            {month.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface Props {
  data: KasHarianListItem[];
  meta: PaginationMeta;
  hasNextPage: boolean;
  isLoading?: boolean;
  isFetching?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  onView: (item: KasHarianListItem) => void;
  onPay: (item: KasHarianListItem) => void;
  onEdit: (item: KasHarianListItem) => void;
  onDelete: (item: KasHarianListItem) => void;
  onSyncPpnData?: (item: KasHarianListItem) => void;
  onSyncTransactionFlow?: (item: KasHarianListItem) => void;
  onToggleStatus?: (item: KasHarianListItem) => void;
  onPageChange?: (page: number) => void;
  canEdit?: boolean;
  canDelete?: boolean;
  selectedMonth?: string;
  onMonthChange?: (month: string) => void;
  showMonthFilter?: boolean;
}

const hasUnitTransactionBilling = (item: KasHarianListItem) =>
  item.unitTransactionBillingId !== undefined && item.unitTransactionBillingId !== null;

const canSyncPpnData = (item: KasHarianListItem) => item.is_paid === true && item.isValid === true;

export default function KasHarianTable({
  data,
  meta,
  hasNextPage,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  onView,
  onPay,
  onEdit,
  onDelete,
  onSyncPpnData,
  onSyncTransactionFlow,
  onToggleStatus,
  onPageChange,
  canEdit = true,
  canDelete = true,
  selectedMonth,
  onMonthChange,
  showMonthFilter = false,
}: Props) {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';
  const page = meta.currentPage;
  const [sortBy, setSortBy] = useState<string>('date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [internalMonth, setInternalMonth] = useState<string>('all');

  const activeMonth = selectedMonth !== undefined ? selectedMonth : internalMonth;

  const handleMonthChange = (month: string) => {
    if (onMonthChange) {
      onMonthChange(month);
    } else {
      setInternalMonth(month);
    }
  };

  const filteredData = useMemo(() => {
    // If controlled by parent, parent already filtered data before pagination
    if (selectedMonth !== undefined || activeMonth === 'all') {
      return data;
    }
    return filterKasHarianByMonth(data, activeMonth);
  }, [data, selectedMonth, activeMonth]);

  const sortedData = useMemo(() => {
    if (!sortBy) return filteredData;
    if (sortBy === 'date') {
      return [...filteredData].sort((a, b) =>
        sortKasHarianByMonthDescDayAsc(a, b, sortDirection)
      );
    }
    return [...filteredData].sort((a, b) => {
      let aVal = (a as any)[sortBy];
      let bVal = (b as any)[sortBy];

      if (typeof aVal === 'string') {
        aVal = aVal.toLowerCase();
        bVal = bVal.toLowerCase();
      }

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredData, sortBy, sortDirection]);

  const columns = useMemo<ColumnDef<KasHarianListItem>[]>(
    () => [
      {
        header: 'NOTA REFF',
        accessorKey: 'code',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <div className="flex flex-col items-start gap-1.5 py-0.5">
            <div className="flex items-center gap-1.5">
              {(item.unitTransactionBillingId || item.goodsTransactionBillingId) ? (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="cursor-help text-[#18385b] hover:text-[#102843] transition-colors flex items-center shrink-0"
                      >
                        <Info className="h-3.5 w-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" align="center" className="max-w-xs bg-slate-900 text-white rounded-md p-2 text-xs shadow-md">
                      Data Arus Transaksi Kas Harian ini terhubung dengan data Administrasi
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ) : null}
              <CopyBox
                text={`${item.code || '-'}`}
                href={slug ? `/dashboard/${slug}/finance/transaksi-kas-harian/${item.id}` : undefined}
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Badge Status Lunas */}
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide inline-flex items-center gap-1',
                  item.is_paid
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700',
                )}
              >
                {item.is_paid ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <Clock className="h-3 w-3" />
                )}
                <span>{item.is_paid ? 'Lunas' : 'Belum Lunas'}</span>
              </Badge>

              {/* Badge Status Posting */}
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide inline-flex items-center gap-1',
                  item.is_posted
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-slate-100 text-slate-600',
                )}
              >
                {item.is_posted ? (
                  <ShieldCheck className="h-3 w-3" />
                ) : (
                  <ShieldAlert className="h-3 w-3 text-slate-400" />
                )}
                <span>{item.is_posted ? 'Diposting' : 'Belum Diposting'}</span>
              </Badge>

              {/* Badge Status Seimbang (is_ballanced) */}
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide inline-flex items-center gap-1',
                  (item.is_ballanced ?? item.is_balanced)
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700',
                )}
              >
                <Scale className="h-3 w-3" />
                <span>{(item.is_ballanced ?? item.is_balanced) ? 'Seimbang' : 'Belum Seimbang'}</span>
              </Badge>

              {/* Badge Permintaan Perubahan Data dari Arus Transaksi */}
              {item.is_update_request && (
                <Badge
                  variant="outline"
                  className="rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide inline-flex items-center gap-1 border-amber-300 bg-amber-50 text-amber-800"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Butuh Persetujuan</span>
                </Badge>
              )}
            </div>
          </div>
        ),
      },
      {
        header: 'No Invoice',
        accessorKey: 'invoiceNumber',
        sortable: true,
        alignment: 'left',
        cell: (item) => item.invoiceNumber ? <CopyBox text={item.invoiceNumber} /> : '-',
      },
      {
        header: 'TANGGAL',
        accessorKey: 'date',
        sortable: true,
        alignment: 'left',
        cell: (item) => formatDate(item.last_payment_at || item.date),
      },
      {
        header: 'NAMA TRANSAKSI',
        accessorKey: 'note',
        sortable: true,
        alignment: 'left',
        cell: (item) => <TextTruncate text={item.note || '-'} maxLength={15} />,
      },
      {
        header: 'DEBET IDR',
        accessorKey: 'debet',
        sortable: true,
        alignment: 'left',
        cell: (item) => {
          const debetVal = item.cash_position?.debet_idr_total ?? item.debet;
          return (
            <div className="flex items-center justify-start gap-1 text-green-600 font-medium">
              {item.isValid === true && debetVal > 0 ? (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button type="button" className="cursor-help text-green-400 hover:text-green-600 transition-colors">
                        <CheckCircle className="h-4 w-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" align="center" className="max-w-xs bg-slate-900 text-white rounded-md p-2 text-xs shadow-md">
                      Nominal telah disesuaikan
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ) : null}
              <span>{currenciesFormat('idr', debetVal)}</span>
            </div>
          );
        },
      },
      {
        header: 'KREDIT IDR',
        accessorKey: 'credit',
        sortable: true,
        alignment: 'left',
        cell: (item) => {
          const creditVal = item.cash_position?.credit_idr_total ?? item.credit;
          return (
            <div className="flex items-center justify-start gap-1 text-red-600 font-medium">
              {item.isValid === true && creditVal > 0 ? (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button type="button" className="cursor-help text-green-400 hover:text-green-600 transition-colors">
                        <CheckCircle className="h-4 w-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" align="center" className="max-w-xs bg-slate-900 text-white rounded-md p-2 text-xs shadow-md">
                      Nominal telah disesuaikan
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ) : null}
              <span>{currenciesFormat('idr', creditVal)}</span>
            </div>
          );
        },
      },
      {
        header: 'DEBET USD',
        accessorKey: 'debet_usd',
        sortable: true,
        alignment: 'left',
        cell: (item) => {
          const debetUsdVal = item.cash_position?.debet_usd_total ?? item.debet_usd;
          return <span className="font-medium text-green-600">{currenciesFormat('usd', debetUsdVal)}</span>;
        },
      },
      {
        header: 'KREDIT USD',
        accessorKey: 'credit_usd',
        sortable: true,
        alignment: 'left',
        cell: (item) => {
          const creditUsdVal = item.cash_position?.credit_usd_total ?? item.credit_usd;
          return <span className="font-medium text-red-600">{currenciesFormat('usd', creditUsdVal)}</span>;
        },
      },
      {
        header: 'KURANG BAYAR IDR',
        accessorKey: 'remaining_payment',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <span className="font-medium text-amber-700">{currenciesFormat('idr', item.remaining_payment ?? 0)}</span>
        ),
      },
      {
        header: 'KURANG BAYAR USD',
        accessorKey: 'remaining_payment_usd',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <span className="font-medium text-amber-700">{currenciesFormat('usd', item.remaining_payment_usd ?? 0)}</span>
        ),
      },
      {
        header: 'Aksi',
        alignment: 'left',
        sticky: 'right',
        cell: (item) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-full">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[150px] rounded-md border-slate-200 p-1.5 shadow-lg">
              <DropdownMenuItem onClick={() => item.source === 'billing' ? onPay(item) : onView(item)} className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer">
                Detail
              </DropdownMenuItem>
              {item.cashFlowId && canEdit ? (
                <DropdownMenuItem onClick={() => onEdit(item)} className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer">
                  Edit
                </DropdownMenuItem>
              ) : null}
              {item.cashFlowId && onToggleStatus ? (
                <>
                  {!item.is_paid ? (
                    <DropdownMenuItem
                      onClick={() => onToggleStatus(item)}
                      className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer font-medium disabled:cursor-not-allowed"
                      disabled={isKasHarianMarkPaidBlocked(item)}
                    >
                      Tandai Lunas
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      onClick={() => onToggleStatus(item)}
                      className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer font-medium"
                    >
                      Tandai Belum Lunas
                    </DropdownMenuItem>
                  )}
                </>
              ) : null}
              {item.cashFlowId && onSyncPpnData ? (
                <DropdownMenuItem
                  onClick={() => {
                    if (canSyncPpnData(item)) onSyncPpnData(item);
                  }}
                  className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer font-medium"
                  disabled={!canSyncPpnData(item)}
                >
                  Sinkronasi PPN
                </DropdownMenuItem>
              ) : null}
              {item.cashFlowId && onSyncTransactionFlow && canEdit ? (
                <DropdownMenuItem
                  onClick={() => onSyncTransactionFlow(item)}
                  disabled={!item.is_update_request || Boolean(item.is_update_approve)}
                  className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer font-medium disabled:cursor-not-allowed"
                >
                  Setujui Perubahan Data
                </DropdownMenuItem>
              ) : null}
              {item.source === 'manual' && canDelete ? (
                <DropdownMenuItem
                  onClick={() => {
                    if (!hasUnitTransactionBilling(item)) onDelete(item);
                  }}
                  className="rounded-md px-3 py-2 text-sm text-red-600 focus:bg-red-50 focus:text-red-600 cursor-pointer"
                  disabled={hasUnitTransactionBilling(item)}
                >
                  Hapus
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [canDelete, canEdit, onPay, onView, onEdit, onToggleStatus, onSyncPpnData, onSyncTransactionFlow, onDelete, slug]
  );

  const totals = useMemo(
    () =>
      sortedData.reduce(
        (acc, item) => ({
          debetIdr: acc.debetIdr + Number(item.cash_position?.debet_idr_total ?? item.debet ?? 0),
          creditIdr: acc.creditIdr + Number(item.cash_position?.credit_idr_total ?? item.credit ?? 0),
          debetUsd: acc.debetUsd + Number(item.cash_position?.debet_usd_total ?? item.debet_usd ?? 0),
          creditUsd: acc.creditUsd + Number(item.cash_position?.credit_usd_total ?? item.credit_usd ?? 0),
          remainingIdr: acc.remainingIdr + Number(item.remaining_payment ?? 0),
          remainingUsd: acc.remainingUsd + Number(item.remaining_payment_usd ?? 0),
        }),
        { debetIdr: 0, creditIdr: 0, debetUsd: 0, creditUsd: 0, remainingIdr: 0, remainingUsd: 0 },
      ),
    [sortedData],
  );

  const summaryCells: TableSummaryCell[] = [
    { key: 'debetIdr', currency: 'idr', value: totals.debetIdr, colorClass: 'text-green-600' },
    { key: 'creditIdr', currency: 'idr', value: totals.creditIdr, colorClass: 'text-red-600' },
    { key: 'debetUsd', currency: 'usd', value: totals.debetUsd, colorClass: 'text-green-600' },
    { key: 'creditUsd', currency: 'usd', value: totals.creditUsd, colorClass: 'text-red-600' },
    { key: 'remainingIdr', currency: 'idr', value: totals.remainingIdr, colorClass: 'text-amber-700' },
    { key: 'remainingUsd', currency: 'usd', value: totals.remainingUsd, colorClass: 'text-amber-700' },
  ];

  return (
    <div className="space-y-4">
      {isError ? (
        <div className="bg-red-50 border border-red-200 rounded-md p-6 text-center">
          <p className="text-sm text-red-600">{errorMessage ?? 'Gagal memuat data transaksi kas harian'}</p>
          {onRetry ? (
            <Button type="button" variant="outline" onClick={onRetry} className="mt-3">
              Retry
            </Button>
          ) : null}
        </div>
      ) : null}

      <BaseTable
        data={sortedData}
        columns={columns}
        loading={isLoading}
        footer={
          sortedData.length > 0 ? (
            <TableSummaryFooterRow
              label="Total"
              labelColSpan={4}
              cells={summaryCells}
              alignment="left"
            />
          ) : undefined
        }
        headerActions={
          showMonthFilter ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600 sm:text-sm whitespace-nowrap">Filter Bulan:</span>
              <KasHarianMonthFilter value={activeMonth} onChange={handleMonthChange} />
            </div>
          ) : undefined
        }
        meta={{
          currentPage: page,
          perPage: meta.perPage,
          lastPage: meta.lastPage,
          total: meta.total,
        }}
        onPageChange={onPageChange}
        sortBy={sortBy}
        sortDirection={sortDirection}
        onSortChange={(key, direction) => {
          setSortBy(key);
          setSortDirection(direction as 'asc' | 'desc');
        }}
      />
    </div>
  );
}
