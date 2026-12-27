import * as React from 'react';
import { MoreVertical } from 'lucide-react';
import type { DoInvoice } from '@/@types/do-invoice.types';
import BaseTable, { type ColumnDef } from '@/components/ui/base-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CopyBox } from '@/components/ui/copy-box';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useRouter } from 'next/router';
import { ReferenceLink } from '@/components/ui/reference-link';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { formatDate } from '@/components/ui/format-date';

interface DoInvoiceTableProps {
  data: DoInvoice[];
  isLoading?: boolean;
  detailHref: (invoice: DoInvoice) => string;
  onDetail: (invoice: DoInvoice) => void;
  onEdit?: (invoice: DoInvoice) => void;
  onDelete?: (invoice: DoInvoice) => void;
  canEdit?: boolean;
  canDelete?: boolean;
}

export function DoInvoiceTable({
  data,
  isLoading,
  detailHref,
  onDetail,
  onEdit,
  onDelete,
  canEdit = true,
  canDelete = true,
}: DoInvoiceTableProps) {
  const router = useRouter();
  const slug = router.query.slug as string;

  const columns = React.useMemo<ColumnDef<DoInvoice>[]>(() => [
    {
      header: 'KODE INVOICE', accessorKey: 'code', sortable: true,
      cell: (item) => <CopyBox text={item.code} href={detailHref(item)} />,
    },
    {
      header: 'ORDER LIST',
      accessorKey: 'orderList.code',
      cell: (item) => {
        const list = item.orderLists?.length ? item.orderLists : (item.orderList ? [item.orderList] : []);
        if (list.length === 0) return '-';
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            {list.map((ol) => (
              <CopyBox key={ol.id} text={ol.code} />
            ))}
          </div>
        );
      },
    },
    {
      header: 'CUSTOMER',
      accessorKey: 'customer.name',
      cell: (item) => {
        const customer = item.customer ?? item.orderLists?.[0]?.customer ?? item.orderList?.customer;
        return customer ? (
          <ReferenceLink href={`/dashboard/${slug}/master/customer?search=${customer.name}`}>
            {customer.name}
          </ReferenceLink>
        ) : '-';
      },
    },
    { header: 'TANGGAL', accessorKey: 'date', cell: (item) => formatDate(item.date) },
    { header: 'NOMINAL', accessorKey: 'nominal', alignment: 'left', cell: (item) => currenciesFormat('idr', item.nominal) },
    { header: 'SISA TAGIHAN', accessorKey: 'billingRemainingNominal', alignment: 'left', cell: (item) => currenciesFormat('idr', item.billing?.remainingPayment ?? item.billingRemainingNominal) },
    {
      header: 'STATUS', accessorKey: 'isPaid', alignment: 'left',
      cell: (item) => <Badge variant="outline" className={item.isPaid ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}>{item.isPaid ? 'Lunas' : 'Belum Lunas'}</Badge>,
    },
    {
      header: 'ACTION', alignment: 'left', sticky: 'right',
      cell: (item) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label={`Aksi ${item.code}`}><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => onDetail(item)}>Detail</DropdownMenuItem>
            {onEdit ? (
              <DropdownMenuItem
                disabled={!canEdit || item.isPaid}
                onSelect={() => onEdit(item)}
              >
                Edit
              </DropdownMenuItem>
            ) : null}
            {onDelete ? (
              <DropdownMenuItem
                disabled={!canDelete || item.isPaid}
                onSelect={() => onDelete(item)}
                className="text-rose-600 focus:text-rose-600"
              >
                Hapus
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ], [detailHref, onDetail, onEdit, onDelete, canEdit, canDelete, slug]);

  return <BaseTable data={data} columns={columns} loading={isLoading} defaultSort={{ key: 'id', direction: 'desc' }} />;
}
