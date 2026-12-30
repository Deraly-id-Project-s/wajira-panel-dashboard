import Link from 'next/link';
import { useRouter } from 'next/router';
import { MoreVertical } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import type { LiabilityListItem, LiabilityListMeta } from '@/types/pembayaran-hutang.types';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { SearchPagination } from '@/components/ui/search-pagination';
import { CopyBox } from '@/components/ui/copy-box';
import { ReferenceLink } from '@/components/ui/reference-link';
import { formatDate } from '@/components/ui/format-date';

interface Props {
  data: LiabilityListItem[];
  meta: LiabilityListMeta | null;
  loading?: boolean;
  error?: string | null;
  search?: string;
  perPage?: number;
  currentPage?: number;
  onSearchChange?: (value: string) => void;
  onPerPageChange?: (value: number) => void;
  onPageChange?: (value: number) => void;
  onDelete?: (item: LiabilityListItem) => void;
  onRetry?: () => void;
}

export default function PembayaranHutangTable({ data, meta, loading, error, search, perPage, currentPage, onSearchChange, onPerPageChange, onPageChange, onDelete, onRetry }: Props) {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';
  const showActions = typeof onDelete === 'function';

  const startIndex = meta?.from ?? (data.length > 0 ? ((currentPage ?? 1) - 1) * (perPage ?? 1) + 1 : 0);

  const columns: ColumnDef<LiabilityListItem>[] = [
    {
      header: 'No. Transaksi',
      accessorKey: 'code',
      sortable: true,
      alignment: 'left',
      cell: (item) => (
        <CopyBox
          text={item.code}
          href={slug ? `/dashboard/${slug}/finance/data-pembayaran-hutang/${item.id}` : undefined}
        />
      ),
    },
    {
      header: 'Tanggal',
      accessorKey: 'date',
      sortable: true,
      alignment: 'left',
      cell: (item) => formatDate(item.date),
    },
    {
      header: 'Supplier',
      accessorKey: 'supplier_name',
      sortable: true,
      alignment: 'left',
      cell: (item) => <ReferenceLink href={`/dashboard/${slug}/master/supplier?search=${item.supplier_name}`} >{item?.supplier_name}</ReferenceLink>,
    },
    {
      header: 'Total Hutang',
      accessorKey: 'grand_total',
      sortable: true,
      alignment: 'left',
      cell: (item) => currenciesFormat('idr', item.grand_total)
    },
    {
      header: 'Total Dibayar',
      accessorKey: 'total_paid',
      sortable: true,
      alignment: 'left',
      cell: (item) => currenciesFormat('idr', item.total_paid),
    },
    {
      header: 'Sisa Hutang',
      accessorKey: 'remaining_payment',
      sortable: true,
      alignment: 'left',
      cell: (item) => currenciesFormat('idr', item.remaining_payment),
    },
    {
      header: 'Status',
      alignment: 'left',
      cell: (item) => {
        const percentage = Math.max(0, Math.min(100, item.paid_percentage));
        const isPaid = item.is_paid ?? item.remaining_payment <= 0;
        return (
          <div className="space-y-2 min-w-[140px]">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span>{percentage.toFixed(0)}% terbayar</span>
              <span>{isPaid ? 'Lunas' : 'Belum lunas'}</span>
            </div>
            <Progress value={percentage} className="h-2" />
            {item.is_posted !== undefined && (
              <Badge
                variant="outline"
                className={
                  item.is_posted
                    ? 'border-blue-200 bg-blue-50 text-blue-700 text-[10px]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 text-[10px]'
                }
              >
                {item.is_posted ? 'Diposting' : 'Draft'}
              </Badge>
            )}
          </div>
        );
      },
    }
  ];

  if (showActions) {
    columns.push({
      header: 'Aksi',
      alignment: 'left',
      sticky: 'right',
      cell: (item) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[100px] rounded-md p-2">
            <DropdownMenuItem asChild className="cursor-pointer rounded-md px-3 py-2.5">
              {slug ? <Link href={`/dashboard/${slug}/finance/data-pembayaran-hutang/${item.id}`}>Detail</Link> : <span className="cursor-not-allowed text-slate-400">Detail</span>}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onDelete?.(item)} className="cursor-pointer rounded-md px-3 py-2.5 text-red-600 focus:text-red-700">
              Hapus
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )
    });
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{error}</p>
            {onRetry && (
              <Button variant="outline" onClick={onRetry}>
                Coba Lagi
              </Button>
            )}
          </div>
        </div>
      )}

      {onPageChange && onPerPageChange ? (
        <SearchPagination
          searchValue={search ?? ''}
          onSearchChange={onSearchChange}
          page={currentPage ?? 1}
          perPage={perPage ?? 25}
          total={meta?.total ?? data.length}
          lastPage={meta?.lastPage ?? 1}
          onPageChange={onPageChange}
          onPerPageChange={onPerPageChange}
        >
          <BaseTable
            data={data}
            columns={columns}
            loading={loading}
          />
        </SearchPagination>
      ) : (
        <BaseTable
          data={data}
          columns={columns}
          loading={loading}
          search={search}
          onSearchChange={onSearchChange}
        />
      )}
    </div>
  );
}
