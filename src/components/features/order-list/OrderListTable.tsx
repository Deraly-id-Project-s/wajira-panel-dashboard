import * as React from 'react';
import { FileText, MoreVertical, RotateCcw, Truck } from 'lucide-react';
import type { OrderList, OrderListStatus } from '@/@types/order-list.types';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { cn, resolveResourceUuid } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import {
  getOrderStatusBadgeClassName,
  getOrderStatusLabel,
  getPrimaryTarifItem,
  ORDER_LIST_STATUS_OPTIONS,
} from './order-list.utils';
import { CopyBox } from '@/components/ui/copy-box';
import { ReferenceLink } from '@/components/ui/reference-link';
import { useRouter } from 'next/router';
import { currenciesFormat } from '@/components/ui/currenciesFormat';

interface OrderListTableProps {
  data: OrderList[];
  isLoading?: boolean;
  onDetail: (item: OrderList) => void;
  onEdit: (item: OrderList) => void;
  onDelete: (item: OrderList) => void;
  onUpdateStatus?: (item: OrderList, newStatus: OrderListStatus) => void;
  onProcessInvoice: (item: OrderList) => void;
  processingInvoiceId?: number | null;
  canEdit: boolean;
  canDelete: boolean;
}

export const OrderListTable = React.memo(function OrderListTable({
  data,
  isLoading = false,
  onDetail,
  onEdit,
  onDelete,
  onUpdateStatus,
  onProcessInvoice,
  processingInvoiceId,
  canEdit,
  canDelete,
}: OrderListTableProps) {
  const router = useRouter();
  const { slug } = router.query;
  const slugStr = typeof slug === 'string' ? slug : '';

  const columns = React.useMemo<ColumnDef<OrderList>[]>(
    () => [
      {
        header: 'KODE ORDER',
        accessorKey: 'code',
        sortable: true,
        cell: (item) => <CopyBox text={item.code || '-'} href={`/dashboard/${slugStr}/order-list/detail/${encodeURIComponent(resolveResourceUuid(item))}`} />
      },
      {
        header: 'STATUS',
        accessorKey: 'status',
        alignment: 'left',
        cell: (item) => {
          const isStatusEditable = canEdit && (item.status === 'draft' || item.status === 'deliver');

          if (!isStatusEditable) {
            return (
              <span
                className={cn(
                  'inline-flex items-center justify-center rounded-full border px-3 py-1 text-xs font-semibold',
                  getOrderStatusBadgeClassName(item.status)
                )}
              >
                {getOrderStatusLabel(item.status)}
              </span>
            );
          }

          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    'inline-flex items-center justify-center rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer transition-colors hover:opacity-80 focus:outline-none',
                    getOrderStatusBadgeClassName(item.status)
                  )}
                >
                  {getOrderStatusLabel(item.status)}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-[140px] rounded-md border-slate-200 shadow-lg p-1">
                <div className="px-2 py-1.5 text-xs font-semibold text-slate-500">Ubah Status</div>
                <DropdownMenuSeparator />
                {ORDER_LIST_STATUS_OPTIONS.filter((opt) => opt.value === 'draft' || opt.value === 'deliver').map((option) => (
                  <DropdownMenuItem
                    key={option.value}
                    disabled={item.status === option.value}
                    onSelect={() => {
                      if (item.status !== option.value && onUpdateStatus) {
                        onUpdateStatus(item, option.value);
                      }
                    }}
                    className={cn('cursor-pointer rounded-md px-2.5 py-2 text-xs font-medium', item.status === option.value && 'bg-slate-100 opacity-50')}
                  >
                    {option.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
      {
        header: 'NAMA CUSTOMER',
        accessorKey: 'customer.name',
        sortable: true,
        cell: (item) => {
          const customerNames = Array.from(
            new Set(
              [
                ...(item.customers ?? []).map((c) => c.name),
                ...(item.tarifs ?? []).map((t) => t.customer?.name),
                item?.customer?.name,
              ].filter((name): name is string => Boolean(name && name !== '-')),
            ),
          );
          const primaryName = customerNames[0];

          if (!primaryName) return '-';

          return (
            <ReferenceLink href={`/dashboard/${slugStr}/master/customer?search=${encodeURIComponent(primaryName)}`}>
              {customerNames.join(', ')}
            </ReferenceLink>
          );
        },
      },
      {
        header: 'TUJUAN KIRIM',
        accessorKey: 'deliveryDestination',
        cell: (item) => {
          const primaryTarif = getPrimaryTarifItem(item);
          if (item.deliveryDestination) {
            return <span className="text-sm text-gray-700">{item.deliveryDestination}</span>;
          }
          return (
            <span className="text-sm text-gray-700">
              {item.tarifs.length > 1 ? (
                <span className="flex flex-col gap-0.5">
                  {item.tarifs.map((t, idx) => (
                    <span key={t.id || idx} className="block text-xs text-left">
                      {idx + 1}. {t.deliveryDestination || '-'}
                    </span>
                  ))}
                </span>
              ) : (
                primaryTarif?.deliveryDestination || '-'
              )}
            </span>
          );
        },
      },
      {
        header: 'UJ DRIVER',
        accessorKey: 'ujDriver',
        alignment: 'left',
        cell: (item) => <span className="text-sm text-gray-700">{currenciesFormat('idr', item.ujDriver)}</span>,
      },
      {
        header: 'INV EKSPEDISI',
        accessorKey: 'billInvoice',
        alignment: 'left',
        cell: (item) => <span className="text-sm text-gray-700">{currenciesFormat('idr', item.billInvoice)}</span>,
      },
      {
        header: 'PPN',
        accessorKey: 'ppn',
        alignment: 'left',
        cell: (item) => {
          const isAttached = Boolean(item.hasPpn || (item.ppn ?? 0) > 0);
          return (
            <div className="flex flex-col items-start gap-1">
              <span className="text-sm text-gray-700 tabular-nums">{currenciesFormat('idr', item.ppn)}</span>
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full px-2 py-0 text-[10px] font-medium',
                  isAttached
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-slate-100 text-slate-500',
                )}
              >
                {isAttached ? 'PPN' : 'Tanpa PPN'}
              </Badge>
            </div>
          );
        },
      },
      {
        header: 'PPH',
        accessorKey: 'pph',
        alignment: 'left',
        cell: (item) => {
          const isAttached = Boolean(item.hasPph || (item.pph ?? 0) > 0);
          return (
            <div className="flex flex-col items-start gap-1">
              <span className="text-sm text-gray-700 tabular-nums">{currenciesFormat('idr', item.pph ?? 0)}</span>
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full px-2 py-0 text-[10px] font-medium',
                  isAttached
                    ? 'border-blue-200 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-slate-100 text-slate-500',
                )}
              >
                {isAttached ? 'PPh' : 'Tanpa PPh'}
              </Badge>
            </div>
          );
        },
      },
      {
        header: 'AKSI',
        alignment: 'left',
        sticky: 'right',
        cell: (item) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 cursor-pointer rounded-full">
                <MoreVertical className="h-4 w-4 text-slate-600" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[170px] rounded-md border-slate-200 p-1.5 shadow-lg">
              <DropdownMenuItem
                onSelect={() => {
                  onDetail(item);
                }}
                className="cursor-pointer rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50"
              >
                Detail
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  onEdit(item);
                }}
                disabled={!canEdit || item?.status !== 'draft'}
                className="cursor-pointer rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50"
              >
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  onDelete(item);
                }}
                disabled={!canDelete || item?.status !== 'draft'}
                className="cursor-pointer rounded-md px-3 py-2 text-sm text-red-600 focus:bg-red-50 focus:text-red-600"
              >
                Hapus
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {item.status === 'draft' ? (
                <DropdownMenuItem
                  onSelect={() => {
                    if (onUpdateStatus) onUpdateStatus(item, 'deliver');
                  }}
                  disabled={!canEdit}
                  className="cursor-pointer rounded-md px-3 py-2 text-sm font-medium text-orange-700 focus:bg-orange-50 focus:text-orange-800"
                >
                  <Truck className="mr-2 h-4 w-4" />
                  Proses DO Ekspedisi
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onSelect={() => {
                    if (onUpdateStatus) onUpdateStatus(item, 'draft');
                  }}
                  disabled={!canEdit}
                  className="cursor-pointer rounded-md px-3 py-2 text-sm font-medium text-slate-700 focus:bg-slate-50 focus:text-slate-900"
                >
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Jadikan Draft
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [onDetail, onEdit, onDelete, onUpdateStatus, canEdit, canDelete, slugStr]
  );

  return (
    <div className="space-y-6">
      <BaseTable
        data={data}
        columns={columns}
        loading={isLoading}
        defaultSort={{ key: 'id', direction: 'desc' }}
      />
    </div>
  );
});
