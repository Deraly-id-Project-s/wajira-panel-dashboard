import { useMemo } from 'react';
import { useRouter } from 'next/router';
import type { Sparepart } from '@/@types/sparepart.types';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { MoreVertical } from 'lucide-react';
import { CopyBox } from '@/components/ui/copy-box';
import { ReferenceLink } from '@/components/ui/reference-link';
import { currenciesFormat } from '@/components/ui/currenciesFormat';

interface SparepartTableProps {
  data: Sparepart[];
  isLoading?: boolean;
  onEdit: (item: Sparepart) => void;
  onDelete: (item: Sparepart) => void;
  canEdit: boolean;
  canDelete: boolean;
}

export const SparepartTable = ({
  data,
  isLoading = false,
  onEdit,
  onDelete,
  canEdit,
  canDelete,
}: SparepartTableProps) => {
  const router = useRouter();
  const { slug } = router.query;
  const slugStr = typeof slug === 'string' ? slug : '';

  const columns = useMemo<ColumnDef<Sparepart>[]>(
    () => [
      {
        header: 'Kode',
        accessorKey: 'code',
        sortable: true,
        alignment: 'left',
        cell: (item) => <CopyBox text={item.code} />,
      },
      {
        header: 'Nama Sparepart',
        accessorKey: 'name',
        sortable: true,
        alignment: 'left',
      },
      {
        header: 'Merek',
        accessorKey: 'brand.name',
        sortable: true,
        alignment: 'left',
        cell: (item) => {
          const label = item.brand?.name ?? (item.brandId ? String(item.brandId) : '');
          if (!label) return '-';
          return (
            <ReferenceLink href={`/dashboard/${slugStr}/master/brand?search=${encodeURIComponent(label)}`}>
              {label}
            </ReferenceLink>
          );
        },
      },
      {
        header: 'Grup',
        accessorKey: 'category.name',
        sortable: true,
        alignment: 'left',
        cell: (item) => item?.category?.name || item.group || '-',
      },
      {
        header: 'Satuan',
        accessorKey: 'unit_type',
        sortable: true,
        alignment: 'left',
        cell: (item) => item.unit_type || '-',
      },
      {
        header: 'Harga Beli',
        accessorKey: 'purchasePrice',
        sortable: true,
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.purchasePrice ?? item.price ?? 0),
      },
      {
        header: 'Harga Jual',
        accessorKey: 'sellingPrice',
        sortable: true,
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.sellingPrice ?? item.price ?? 0),
      },
      {
        header: 'Aksi',
        alignment: 'left',
        sticky: 'right',
        cell: (item) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 p-0 rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[150px] rounded-md border-slate-200 p-1.5 shadow-lg">
              <DropdownMenuItem
                onClick={() => onEdit(item)}
                disabled={!canEdit}
                className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer"
              >
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onDelete(item)}
                disabled={!canDelete}
                className="rounded-md px-3 py-2 text-sm text-red-600 focus:bg-red-50 focus:text-red-600 cursor-pointer"
              >
                Hapus
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [canEdit, canDelete, onEdit, onDelete, slugStr]
  );

  return (
    <BaseTable
      data={data}
      columns={columns}
      loading={isLoading}
      defaultSort={{ key: 'code', direction: 'asc' }}
    />
  );
};
