import { useMemo } from 'react';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { SearchPagination } from '@/components/ui/search-pagination';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { MoreVertical, Plus, Lock } from 'lucide-react';
import type { Account } from '@/@types/account.types';
import type { PaginationMeta } from '@/@types/pagination.types';
import { Badge } from '@/components/ui/badge';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { getAccountCategoryBadgeClass, getAccountCategoryLabel, getAccountClassBadgeClass, getAccountClassLabel } from '@/lib/account';

interface AccountTableProps {
  data: Account[];
  meta?: PaginationMeta;
  search: string;
  page: number;
  perPage: number;
  isLoading?: boolean;
  onSearchChange: (value: string) => void;
  onAdd: () => void;
  onEdit: (account: Account) => void;
  onDelete: (account: Account) => void;
  onDetail?: (account: Account) => void;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
  canEdit: boolean;
  canDelete: boolean;
}

export const AccountTable = ({ data, meta, search, page, perPage, isLoading = false, onSearchChange, onAdd, onEdit, onDelete, onDetail, onPageChange, onPerPageChange, canEdit, canDelete }: AccountTableProps) => {
  const columns = useMemo<ColumnDef<Account>[]>(
    () => [
      {
        header: 'KODE',
        accessorKey: 'code',
        sortable: true,
        cell: (item) => (
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-sm text-gray-900">{item.code}</span>
            {item.is_lock && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex cursor-help p-0.5">
                    <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  Akun ini merupakan data default yang tidak bisa dihapus!
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        ),
      },
      {
        header: 'NAMA AKUN',
        accessorKey: 'name',
        sortable: true,
        cell: (item) => <span className="text-sm text-gray-900">{item.name}</span>,
      },
      {
        header: 'GRUP',
        accessorKey: 'accountGroupCode',
        sortable: true,
        cell: (item) => <span className="text-sm text-gray-600">{item.accountGroupCode ?? '-'}</span>,
      },
      {
        header: 'TIPE AKUN',
        accessorKey: 'type',
        sortable: true,
        alignment: 'left',
        cell: (item) => {
          if (!item.type) return <span className="text-gray-400">-</span>;
          const isDebet = item.type === 'debet' || item.type === 'debit';
          return (
            <Badge
              variant="outline"
              className={
                isDebet
                  ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-50'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-50'
              }
            >
              {isDebet ? 'Debet' : 'Kredit'}
            </Badge>
          );
        },
      },
      {
        header: 'SALDO AKUN',
        accessorKey: 'amount',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <span className="font-medium text-slate-900">
            {currenciesFormat('idr', item.amount ?? 0)}
          </span>
        ),
      },
      {
        header: 'KATEGORI POS',
        accessorKey: 'pos_code',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <span className="text-sm font-mono text-slate-600">
            {item.pos_code ?? item.posCode ?? '-'}
          </span>
        ),
      },
      {
        header: 'KLASIFIKASI',
        accessorKey: 'class',
        sortable: true,
        cell: (item) => {
          if (!item.class) return <span className="text-gray-400">-</span>;

          return (
            <Badge variant="outline" className={getAccountClassBadgeClass(item.class)}>
              {getAccountClassLabel(item.class)}
            </Badge>
          );
        },
      },
      {
        header: 'DESKRIPSI',
        accessorKey: 'description',
        sortable: true,
        cell: (item) => <span className="text-sm text-gray-600">{item.description ?? '-'}</span>,
      },
      {
        header: 'KATEGORI',
        accessorKey: 'category',
        sortable: true,
        cell: (item) => {
          if (!item.category) return <span className="text-gray-400">-</span>;

          return (
            <Badge variant="outline" className={getAccountCategoryBadgeClass(item.category)}>
              {getAccountCategoryLabel(item.category)}
            </Badge>
          );
        },
      },
      {
        header: 'STATUS',
        accessorKey: 'isActive',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <Badge variant={item.isActive ? 'default' : 'secondary'} className={item.isActive ? '' : 'bg-gray-200 text-gray-700'}>
            {item.isActive ? 'Aktif' : 'Nonaktif'}
          </Badge>
        ),
      },
      {
        header: 'Aksi',
        alignment: 'left',
        sticky: 'right',
        cell: (item) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0 rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[150px] rounded-md border-slate-200 p-1.5 shadow-lg">
              {onDetail && (
                <DropdownMenuItem
                  onClick={() => onDetail(item)}
                  className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer"
                >
                  Detail
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() => onEdit(item)}
                disabled={Boolean(item.is_journal_prevent) || !canEdit}
                className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer disabled:cursor-not-allowed"
              >
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onDelete(item)}
                className="rounded-md px-3 py-2 text-sm text-red-600 focus:bg-red-50 focus:text-red-600 cursor-pointer disabled:cursor-not-allowed"
                disabled={Boolean(item.is_lock) || Boolean(item.is_journal_prevent) || !canDelete}
              >
                Hapus
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [onEdit, onDelete, onDetail, canEdit, canDelete],
  );

  return (
    <SearchPagination
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder="Cari akun"
      page={page}
      perPage={perPage}
      total={meta?.total ?? data.length}
      lastPage={meta?.lastPage ?? 1}
      onPageChange={onPageChange}
      onPerPageChange={onPerPageChange}
      actions={
        <Button onClick={onAdd} variant="default">
          <Plus className="mr-2 h-4 w-4" />
          Tambah Data
        </Button>
      }
    >
      <BaseTable
        data={data}
        columns={columns}
        loading={isLoading}
        defaultSort={{ key: 'code', direction: 'asc' }}
      />
    </SearchPagination>
  );
};
