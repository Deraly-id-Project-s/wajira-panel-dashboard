import { useCallback, useMemo, useState, useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { UnitTransaction } from '@/@types/unit-transaction.types';
import { Eye, MoreVertical, Pencil, Plus, Search, Trash2, RotateCcw, AlertTriangle, Printer } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { format } from 'date-fns';
import { useRouter } from 'next/router';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { PaginationMeta } from '@/@types/pagination.types';
import { Badge } from '@/components/ui/badge';
import { cn, resolveResourceUuid } from '@/lib/utils';
import SearchVehicleModal from '@/components/features/vehicle/SearchVehicleModal';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { CopyBox } from '@/components/ui/copy-box';
import { ReferenceLink } from '@/components/ui/reference-link';
import { formatDate } from '@/components/ui/format-date';
import {
  isUnitUsdTransaction,
  getUnitTransactionBrutoUsd,
  getUnitTransactionOtherFeeUsd,
  getUnitTransactionRemainingPaymentUsd,
} from '@/utils/payment-helpers';

export interface PurchaseTableProps {
  data: UnitTransaction[];
  meta?: PaginationMeta;
  onDelete: (id: string) => void;
  onAdd?: () => void;
  slug: string;
  onPageChange?: (page: number) => void;
  onPerPageChange?: (perPage: number) => void;
  search?: string;
  canEdit?: boolean;
  canDelete?: boolean;
  canCreate?: boolean;
  onSearchChange?: (value: string) => void;
  loading?: boolean;
  startDate?: string | null;
  endDate?: string | null;
  onDateRangeChange?: (start: string | null, end: string | null) => void;
}

export default function PurchaseTable({
  data,
  meta,
  onDelete,
  onAdd,
  slug,
  onPageChange,
  onPerPageChange,
  loading,
  search,
  canEdit,
  canDelete,
  canCreate,
  onSearchChange,
  startDate,
  endDate,
  onDateRangeChange,
}: PurchaseTableProps) {
  const router = useRouter();
  const [localSearch, setLocalSearch] = useState(search || '');
  const [billingFilter, setBillingFilter] = useState<'all' | 'paid' | 'unpaid'>('all');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'created_at', direction: 'desc' });
  const [isVehicleSearchOpen, setIsVehicleSearchOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Debounce search
  useEffect(() => {
    setLocalSearch(search || '');
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (onSearchChange && localSearch !== (search || '')) {
        onSearchChange(localSearch);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [localSearch, onSearchChange, search]);

  const isRefunded = useCallback((item: UnitTransaction) => {
    const val = (item as any).is_refunded ?? item.isRefunded;
    if (typeof val === 'boolean') return val;
    if (typeof val === 'number') return val === 1;
    if (typeof val === 'string') return val === '1' || val.toLowerCase() === 'true';
    return String(item.stock_state ?? '').toLowerCase() === 'inbound_return';
  }, []);
  const getBillingLabel = useCallback(
    (item: UnitTransaction) => {
      if (isRefunded(item)) return 'Refund';
      return item.isPaid ? 'Lunas' : 'Belum Lunas';
    },
    [isRefunded]
  );

  const getRemainingPayment = (item: UnitTransaction) => {
    if (item.isPaid) return item.remainingPayment || 0;
    if (!item.remainingPayment) return item.transaction_bruto_total || 0;
    return item.remainingPayment || 0;
  };

  const processedData = useMemo(() => {
    const filtered = data.filter((item) => {
      if (billingFilter === 'paid') return Boolean(item.isPaid);
      if (billingFilter === 'unpaid') return !Boolean(item.isPaid);
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      const factor = sortConfig.direction === 'asc' ? 1 : -1;

      const compareDate = (valueA?: string, valueB?: string) => {
        const dateA = valueA ? new Date(valueA).getTime() : 0;
        const dateB = valueB ? new Date(valueB).getTime() : 0;
        return (dateA - dateB) * factor;
      };

      const compareNumber = (valueA?: number, valueB?: number) => ((Number(valueA ?? 0) - Number(valueB ?? 0)) * factor);
      const compareText = (valueA?: string, valueB?: string) => (String(valueA ?? '').localeCompare(String(valueB ?? '')) * factor);

      switch (sortConfig.key) {
        case 'code':
          return compareText(a.code, b.code);
        case 'created_at':
          return compareDate(a.created_at, b.created_at);
        case 'supplier':
          return compareText(a.supplier, b.supplier);
        case 'warehouse':
          return compareText(a.warehouse, b.warehouse);
        case 'transaction_bruto_total':
          return compareNumber(
            isUnitUsdTransaction(a) ? getUnitTransactionBrutoUsd(a) : a.transaction_bruto_total,
            isUnitUsdTransaction(b) ? getUnitTransactionBrutoUsd(b) : b.transaction_bruto_total
          );
        case 'transaction_bbn_total':
          return compareNumber(a.transaction_bbn_total, b.transaction_bbn_total);
        case 'transaction_other_fee':
          return compareNumber(
            isUnitUsdTransaction(a) ? getUnitTransactionOtherFeeUsd(a) : a.transaction_other_fee,
            isUnitUsdTransaction(b) ? getUnitTransactionOtherFeeUsd(b) : b.transaction_other_fee
          );
        case 'expedition_fee_total':
          return compareNumber(a.expedition_fee_total, b.expedition_fee_total);
        case 'transaction_dpp_total':
          return compareNumber(a.transaction_dpp_total, b.transaction_dpp_total);
        case 'transaction_ppn_total':
          return compareNumber(a.transaction_ppn_total, b.transaction_ppn_total);
        case 'remainingPayment':
          return compareNumber(
            isUnitUsdTransaction(a) ? getUnitTransactionRemainingPaymentUsd(a) : getRemainingPayment(a),
            isUnitUsdTransaction(b) ? getUnitTransactionRemainingPaymentUsd(b) : getRemainingPayment(b)
          );
        case 'stock_state':
          return compareText(a.stock_state, b.stock_state);
        case 'billing':
          return compareText(getBillingLabel(a), getBillingLabel(b));
        case 'is_refunded':
          return compareText(isRefunded(a) ? 'Refund Beli' : '-', isRefunded(b) ? 'Refund Beli' : '-');
        default:
          return 0;
      }
    });

    return sorted;
  }, [data, billingFilter, sortConfig, getBillingLabel, isRefunded]);

  const currentPage = meta?.currentPage ?? 1;
  const itemsPerPage = meta?.perPage ?? 25;
  const totalPages = meta?.lastPage ?? 1;
  const totalEntries = billingFilter === 'all' ? meta?.total ?? processedData.length : processedData.length;

  const pagedData = useMemo(() => {
    if (meta || !onPageChange) {
      return processedData;
    }
    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    return processedData.slice(start, end);
  }, [processedData, meta, onPageChange, currentPage, itemsPerPage]);

  const handleItemsPerPageChange = (value: string) => {
    const parsed = Number(value);
    onPerPageChange?.(parsed);
  };

  const columns: ColumnDef<UnitTransaction>[] = useMemo(
    () => [
      {
        header: 'No. Transaksi',
        accessorKey: 'code',
        sortable: true,
        alignment: 'left',
        cell: (item) => {
          const showUnBilled = !isRefunded(item) && (!item.isPaid || item.unit_transaction_billing?.is_paid === false || item.billing_summary?.is_paid === false);
          const showUnVerified = item.isUnitTypeDetailValid === false;

          let tooltipText = '';
          if (showUnBilled && showUnVerified) {
            tooltipText = 'Tagihan belum lunas dan detail tipe unit belum lengkap/belum valid';
          } else if (showUnBilled) {
            tooltipText = 'Tagihan belum lunas';
          } else if (showUnVerified) {
            tooltipText = 'Detail tipe unit belum lengkap/belum valid';
          }

          return (
            <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
              {(showUnBilled || showUnVerified) && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button type="button" className="cursor-help text-amber-500 hover:text-amber-600 transition-colors flex items-center shrink-0">
                        <AlertTriangle className="h-4 w-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" align="center" className="max-w-xs bg-slate-900 text-white rounded-md p-2 text-xs shadow-md">
                      {tooltipText}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
              <CopyBox text={item.code} href={`/dashboard/${slug}/transaksi/pembelian-unit/${encodeURIComponent(resolveResourceUuid(item))}`} />
            </div>
          );
        },
      },
      {
        header: 'Tanggal',
        accessorKey: 'created_at',
        sortable: true,
        alignment: 'left',
        cell: (item) => formatDate(item?.created_at) || '-',
      },
      {
        header: 'Supplier',
        accessorKey: 'supplier',
        sortable: true,
        cell: (item) => (
          <ReferenceLink href={`/dashboard/${slug}/master/supplier?search=${encodeURIComponent(item.supplier || '')}`}>
            {item.supplier || '-'}
          </ReferenceLink>
        ),
      },
      {
        header: 'Bruto Total',
        alignment: 'left',
        accessorKey: 'transaction_bruto_total',
        sortable: true,
        cell: (item) => {
          if (isUnitUsdTransaction(item)) {
            return currenciesFormat('usd', getUnitTransactionBrutoUsd(item));
          }
          return currenciesFormat('idr', item.transaction_bruto_total);
        },
      },
      {
        header: 'BBN Total',
        alignment: 'left',
        accessorKey: 'transaction_bbn_total',
        sortable: true,
        cell: (item) => (isUnitUsdTransaction(item) ? '-' : currenciesFormat('idr', item.transaction_bbn_total)),
      },
      {
        header: 'Ekspedisi Total',
        alignment: 'left',
        accessorKey: 'expedition_fee_total',
        sortable: true,
        cell: (item) => (isUnitUsdTransaction(item) ? '-' : currenciesFormat('idr', item.expedition_fee_total)),
      },
      {
        header: 'Biaya Lainnya',
        alignment: 'left',
        accessorKey: 'transaction_other_fee',
        sortable: true,
        cell: (item) => {
          if (isUnitUsdTransaction(item)) {
            return currenciesFormat('usd', getUnitTransactionOtherFeeUsd(item));
          }
          return currenciesFormat('idr', item.transaction_other_fee);
        },
      },
      {
        header: 'DPP Total',
        alignment: 'left',
        className: 'font-semibold',
        accessorKey: 'transaction_dpp_total',
        sortable: true,
        cell: (item) => (isUnitUsdTransaction(item) ? '-' : currenciesFormat('idr', item.transaction_dpp_total)),
      },
      {
        header: 'PPN Total',
        alignment: 'left',
        accessorKey: 'transaction_ppn_total',
        sortable: true,
        cell: (item) => (isUnitUsdTransaction(item) ? '-' : currenciesFormat('idr', item.transaction_ppn_total)),
      },
      {
        header: 'Sisa Pembayaran',
        alignment: 'left',
        accessorKey: 'remainingPayment',
        sortable: true,
        cell: (item) => {
          const isUsd = isUnitUsdTransaction(item);
          const remaining = isUsd
            ? getUnitTransactionRemainingPaymentUsd(item)
            : getRemainingPayment(item);
          return (
            <span className={cn(remaining !== 0 && 'text-red-600 font-semibold')}>
              {isUsd ? currenciesFormat('usd', remaining) : currenciesFormat('idr', remaining)}
            </span>
          );
        },
      },
      {
        header: 'Status Billing',
        alignment: 'left',
        accessorKey: 'billing',
        sortable: true,
        cell: (item) => {
          const label = getBillingLabel(item);
          return (
            <Badge
              className={cn(
                'font-medium',
                label === 'Lunas' && 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
                label === 'Belum Lunas' && 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100',
                label === 'Refund' && 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
              )}
            >
              {label}
            </Badge>
          );
        },
      },
      {
        header: 'Keterangan',
        alignment: 'left',
        accessorKey: 'is_refunded',
        sortable: true,
        cell: (item) => {
          if (!isRefunded(item)) return '-';
          return (
            <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700 font-medium">
              Refund Beli
            </Badge>
          );
        },
      },
      {
        header: 'Aksi',
        alignment: 'left',
        sticky: 'right',
        cell: (item) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => router.push(`/dashboard/${slug}/transaksi/pembelian-unit/${encodeURIComponent(resolveResourceUuid(item))}`)}>
                Detail
              </DropdownMenuItem>
              {canEdit && (
                <>
                  <DropdownMenuItem onClick={() => router.push(`/dashboard/${slug}/transaksi/pembelian-unit/${encodeURIComponent(resolveResourceUuid(item))}/edit`)}>
                    Edit
                  </DropdownMenuItem>
                  {(() => {
                    const isPaidInduk = Boolean(item.isPaid || item.billing_summary?.is_paid || item.unit_transaction_billing?.is_paid);
                    if (!isPaidInduk) {
                      return (
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="block w-full">
                                <DropdownMenuItem
                                  disabled
                                  className="opacity-50 cursor-not-allowed text-slate-400"
                                >
                                  Refund Beli
                                </DropdownMenuItem>
                              </span>
                            </TooltipTrigger>
                            <TooltipContent side="left">
                              Transaksi ini belum lunas
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      );
                    }
                    return (
                      <DropdownMenuItem onClick={() => router.push(`/dashboard/${slug}/transaksi/refund-beli?unit_transaction_id=${encodeURIComponent(resolveResourceUuid(item))}`)}>
                        Refund Beli
                      </DropdownMenuItem>
                    );
                  })()}
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="block">
                          <DropdownMenuItem
                            disabled={!item.documentTemplateId}
                            onClick={() => item.documentTemplateId && window.open(`/dashboard/${slug}/transaksi/pembelian-unit/print/${encodeURIComponent(resolveResourceUuid(item))}`, '_blank')}
                          >
                            Print
                          </DropdownMenuItem>
                        </span>
                      </TooltipTrigger>
                      {!item.documentTemplateId && <TooltipContent>Document template belum dipilih.</TooltipContent>}
                    </Tooltip>
                  </TooltipProvider>
                </>
              )}
              {canDelete && (
                <DropdownMenuItem
                  className={cn(
                    "text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer",
                    item.isPaid && "opacity-50 cursor-not-allowed hover:bg-transparent hover:text-red-600 focus:bg-transparent"
                  )}
                  disabled={item.isPaid}
                  onClick={(e) => {
                    if (item.isPaid) {
                      e.preventDefault();
                      return;
                    }
                    onDelete(resolveResourceUuid(item));
                  }}
                >
                  Hapus
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [slug, canEdit, canDelete, onDelete, getBillingLabel, isRefunded, router]
  );

  const headerActions = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
        {/* Search */}
        <div className="relative w-full sm:w-[240px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            type="text"
            placeholder="Search No Transaksi, supplier, nominal..."
            className="pl-8 bg-white h-9 border-slate-300"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
          />
        </div>

        <Button
          type="button"
          tooltip="gunakan fitur ini untuk mencari data detail tipe unit berdasarkan No. Rangka, No. Mesin, Warna"
          variant="outline"
          onClick={() => setIsVehicleSearchOpen(true)}
        >
          Cari Data Kendaraan
        </Button>

        <div className="flex items-center gap-2 whitespace-nowrap">
          <span className="text-sm font-medium text-slate-700">Show</span>
          <Select value={itemsPerPage.toString()} onValueChange={handleItemsPerPageChange}>
            <SelectTrigger className="w-[70px] bg-white h-9 border-slate-300">
              <SelectValue placeholder="25" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="25">25</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
            </SelectContent>
          </Select>
          <span className="text-sm font-medium text-slate-700">Page</span>
        </div>
      </div>

      {/* RIGHT CONTROLS */}
      {onAdd && canCreate && (
        <Button onClick={onAdd} className="btn-primary!">
          <Plus className="mr-2 h-4 w-4" />
          Tambah Data
        </Button>
      )}
    </div >
  );

  const showInternalControls = Boolean(onSearchChange);

  return (
    <div className="space-y-4">
      <BaseTable
        tableId="purchase-table"
        data={pagedData}
        columns={columns}
        loading={loading}
        selectedIds={selectedIds}
        onSelectedIdsChange={setSelectedIds}
        showLimitChange={false}
        perPage={itemsPerPage}
        onPerPageChange={onPerPageChange}
        meta={meta}
        onPageChange={onPageChange}
        headerActions={showInternalControls ? headerActions : undefined}
        addDateRangePicker={showInternalControls && Boolean(onDateRangeChange)}
        startDate={startDate}
        endDate={endDate}
        onDateRangeChange={onDateRangeChange}
      />

      {/* Vehicle Search Modal */}
      <SearchVehicleModal open={isVehicleSearchOpen} onOpenChange={setIsVehicleSearchOpen} type="purchase" />
    </div>
  );
}
