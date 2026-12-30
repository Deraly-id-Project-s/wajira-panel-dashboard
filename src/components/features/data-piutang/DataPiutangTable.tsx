import Link from 'next/link';
import { useRouter } from 'next/router';
import { MoreVertical } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
  onRetry?: () => void;
}

export default function DataPiutangTable({ data, meta, loading, error, search, perPage, currentPage, onSearchChange, onPerPageChange, onPageChange, onRetry }: Props) {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';

  const startIndex = meta?.from ?? (data.length > 0 ? ((currentPage ?? 1) - 1) * (perPage ?? 1) + 1 : 0);

  const columns: ColumnDef<LiabilityListItem>[] = [
    {
      header: 'NO PENJUALAN',
      accessorKey: 'code',
      sortable: true,
      alignment: 'left',
      cell: (item) => (
        <CopyBox
          text={item.code}
          href={slug ? `/dashboard/${slug}/finance/data-piutang/${item.id}` : undefined}
        />
      ),
    },
    {
      header: 'TANGGAL',
      accessorKey: 'date',
      sortable: true,
      alignment: 'left',
      cell: (item) => formatDate(item.date),
    },
    {
      header: 'NAMA CUSTOMER',
      accessorKey: 'supplier_name',
      sortable: true,
      alignment: 'left',
      cell: (item) => <ReferenceLink href={`/dashboard/${slug}/master/customer?search=${encodeURIComponent(item?.supplier_name || '')}`}>{item?.supplier_name}</ReferenceLink>,
    },
    {
      header: 'TOTAL JUAL',
      accessorKey: 'grand_total',
      sortable: true,
      alignment: 'left',
      cell: (item) => currenciesFormat('idr', item.grand_total),
    },
    {
      header: 'TOTAL BAYAR',
      accessorKey: 'total_paid',
      sortable: true,
      alignment: 'left',
      cell: (item) => currenciesFormat('idr', item.total_paid),
    },
    {
      header: 'AMOUNT PIUTANG',
      accessorKey: 'remaining_payment',
      sortable: true,
      alignment: 'left',
      cell: (item) => <span className="font-medium text-orange-600">{currenciesFormat('idr', item.remaining_payment)}</span>,
    },
    {
      header: 'STATUS',
      alignment: 'left',
      cell: (item) => {
        const isPaid = item.is_paid ?? item.remaining_payment <= 0;
        return (
          <div className="flex flex-wrap items-center justify-center gap-1">
            <Badge
              variant="outline"
              className={
                isPaid
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }
            >
              {isPaid ? 'Lunas' : 'Belum Lunas'}
            </Badge>
            {item.is_posted !== undefined && (
              <Badge
                variant="outline"
                className={
                  item.is_posted
                    ? 'border-blue-200 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }
              >
                {item.is_posted ? 'Diposting' : 'Draft'}
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      header: 'ACTION',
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
              {slug ? <Link href={`/dashboard/${slug}/finance/data-piutang/${item.id}`}>Detail</Link> : <span className="text-slate-400 cursor-not-allowed">Detail</span>}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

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