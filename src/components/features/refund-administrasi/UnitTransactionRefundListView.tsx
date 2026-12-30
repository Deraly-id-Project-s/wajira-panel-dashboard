'use client';

import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { MoreVertical, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { SearchPagination } from '@/components/ui/search-pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CopyBox } from '@/components/ui/copy-box';
import { Checkbox } from '@/components/ui/checkbox';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { RefundStatusBadge } from '@/components/features/refund/RefundStatusBadge';
import { usePurchaseById } from '@/hooks/usePurchase';
import { useSalesById } from '@/hooks/useSales';
import { useDeleteRefund, useRefundList } from '@/hooks/useRefundAdministrasi';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import { formatDate } from '@/lib/utils/format';
import { resolveResourceUuid } from '@/lib/utils';
import { getApiErrorMessage } from '@/utils/apiErrorHandler';
import type { UnitTransactionRefund } from '@/@types/refund.type';

interface UnitTransactionRefundListViewProps {
  transactionType: 'purchase' | 'sales';
}

export function UnitTransactionRefundListView({ transactionType }: UnitTransactionRefundListViewProps) {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';
  const unitTransactionId = typeof router.query.unit_transaction_id === 'string' ? router.query.unit_transaction_id : undefined;

  const isPurchase = transactionType === 'purchase';
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<UnitTransactionRefund | null>(null);
  const [deleteFinanceRefund, setDeleteFinanceRefund] = useState(true);

  const { hasPermission } = usePermissionGuard();
  const canCreate = hasPermission('transaction:create');
  const canEdit = hasPermission('transaction:edit');
  const canDelete = hasPermission('transaction:delete');

  const refundQuery = useRefundList({
    page,
    perPage,
    search: search || undefined,
    unit_transaction_id: unitTransactionId,
  });

  const deleteMutation = useDeleteRefund();
  const { data: purchase, isLoading: isLoadingPurchase } = usePurchaseById(
    isPurchase && unitTransactionId ? unitTransactionId : '',
  );
  const { data: sales, isLoading: isLoadingSales } = useSalesById(
    !isPurchase && unitTransactionId ? unitTransactionId : '',
  );

  const parentTransaction = isPurchase ? purchase : sales;
  const isLoadingParent = isPurchase ? isLoadingPurchase : isLoadingSales;
  const listBasePath = isPurchase ? 'pembelian-unit' : 'penjualan-unit';
  const refundBasePath = isPurchase ? 'refund-beli' : 'refund-jual';

  const getDetailHref = useCallback(
    (item: UnitTransactionRefund) => {
      const trxId = resolveResourceUuid(item.transaction) || item.unit_transaction_id;
      const refundId = resolveResourceUuid(item);
      if (!trxId || !refundId) return undefined;
      return isPurchase
        ? `/dashboard/${slug}/transaksi/pembelian-unit/${encodeURIComponent(String(trxId))}/refund/${encodeURIComponent(refundId)}`
        : `/dashboard/${slug}/transaksi/penjualan-unit/${encodeURIComponent(String(trxId))}/refund/${encodeURIComponent(refundId)}`;
    },
    [isPurchase, slug],
  );

  const handleEdit = useCallback(
    (item: UnitTransactionRefund) => {
      const trxId = resolveResourceUuid(item.transaction) || item.unit_transaction_id || '';
      const refundId = resolveResourceUuid(item);
      const basePath = isPurchase ? 'refund-beli' : 'refund-jual';
      void router.push(`/dashboard/${slug}/transaksi/${basePath}/${encodeURIComponent(refundId)}/edit?unit_transaction_id=${encodeURIComponent(String(trxId))}`);
    },
    [isPurchase, router, slug],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync({ id: resolveResourceUuid(deleteTarget), deleteFinanceRefund });
      toast.success('Data berhasil dihapus');
      setDeleteTarget(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error) || 'Gagal menghapus data');
    }
  };

  const columns = useMemo<ColumnDef<UnitTransactionRefund>[]>(
    () => [
      {
        header: 'KODE REFUND',
        accessorKey: 'code',
        sortable: true,
        alignment: 'left',
        cell: (item) => <CopyBox text={item.code} href={getDetailHref(item)} />,
      },
      {
        header: 'TANGGAL REFUND',
        accessorKey: 'refund_date',
        sortable: true,
        alignment: 'left',
        cell: (item) => formatDate(item.refund_date),
      },
      {
        header: 'NOMINAL REFUND',
        accessorKey: 'refund_amount',
        sortable: true,
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.refund_amount),
      },
      {
        header: 'TOTAL DIBAYAR',
        alignment: 'left',
        cell: (item) => {
          const totalPaid = item.total_paid ?? (item.payments ?? []).reduce((acc, p) => acc + Number(p.amount), 0);
          return currenciesFormat('idr', totalPaid);
        },
      },
      {
        header: 'SISA BAYAR',
        alignment: 'left',
        cell: (item) => {
          const totalPaid = item.total_paid ?? (item.payments ?? []).reduce((acc, p) => acc + Number(p.amount), 0);
          const remaining = item.remaining_payment ?? Math.max(0, item.refund_amount - totalPaid);
          return <span className="font-medium text-amber-700">{currenciesFormat('idr', remaining)}</span>;
        },
      },
      {
        header: 'QTY',
        accessorKey: 'total_qty',
        sortable: true,
        alignment: 'left',
        cell: (item) => `${item.total_qty ?? item.items?.length ?? 0} Unit`,
      },
      {
        header: 'STATUS BAYAR',
        accessorKey: 'is_paid',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <Badge
            variant="outline"
            className={
              item.is_paid
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold'
                : 'border-rose-200 bg-rose-50 text-rose-700 font-semibold'
            }
          >
            {item.is_paid ? 'Lunas' : 'Belum lunas'}
          </Badge>
        ),
      },
      ...(!isPurchase
        ? [
            {
              header: 'STATUS',
              accessorKey: 'status',
              sortable: true,
              alignment: 'left' as const,
              cell: (item: UnitTransactionRefund) => (
                <RefundStatusBadge status={item.status === 'approve' || item.status === 'reject' ? item.status : 'waiting'} />
              ),
            },
          ]
        : []),
      {
        header: 'AKSI',
        alignment: 'left',
        sticky: 'right',
        cell: (item) => {
          const detailHref = getDetailHref(item);
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0 cursor-pointer">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="z-50">
                {detailHref ? (
                  <DropdownMenuItem onClick={() => void router.push(detailHref)} className="cursor-pointer">
                    {isPurchase ? 'Detail / Kelola Unit' : 'Detail'}
                  </DropdownMenuItem>
                ) : null}
                {canEdit ? (
                  <DropdownMenuItem onClick={() => handleEdit(item)} className="cursor-pointer">
                    Edit
                  </DropdownMenuItem>
                ) : null}
                {canDelete ? (
                  <DropdownMenuItem
                    className="text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer"
                    onClick={() => {
                      setDeleteFinanceRefund(true);
                      setDeleteTarget(item);
                    }}
                  >
                    Hapus
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [canDelete, canEdit, getDetailHref, handleEdit, isPurchase, router],
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            {
              label: isPurchase ? 'Pembelian Unit' : 'Penjualan Unit',
              onClick: () => void router.push(`/dashboard/${slug}/transaksi/${listBasePath}`),
            },
            { label: isPurchase ? 'Data Refund Pembelian' : 'Data Refund Penjualan' },
          ]}
          title={isPurchase ? 'Data Refund Pembelian' : 'Data Refund Penjualan'}
          subtitle={
            parentTransaction?.code ? (
              <span className="inline-flex items-center gap-1.5">
                <span>{isPurchase ? 'Kode Beli:' : 'Kode Jual:'}</span>
                <span className="font-semibold text-orange-600">{parentTransaction.code}</span>
              </span>
            ) : isPurchase ? (
              'Daftar transaksi refund pembelian unit'
            ) : (
              'Daftar transaksi refund penjualan unit'
            )
          }
          onBack={() => void router.push(`/dashboard/${slug}/transaksi/${listBasePath}`)}
        />

        <SearchPagination
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Cari kode refund..."
          page={refundQuery.data?.meta?.currentPage ?? page}
          perPage={refundQuery.data?.meta?.perPage ?? perPage}
          total={refundQuery.data?.meta?.total ?? (refundQuery.data?.data?.length ?? 0)}
          lastPage={refundQuery.data?.meta?.lastPage ?? 1}
          onPageChange={setPage}
          onPerPageChange={(limit) => {
            setPerPage(limit);
            setPage(1);
          }}
          actions={
            canCreate ? (
              <Button
                onClick={() =>
                  void router.push(
                    `/dashboard/${slug}/transaksi/${refundBasePath}/create?unit_transaction_id=${unitTransactionId || ''}`,
                  )
                }
                className="btn-primary-orange!"
              >
                <Plus className="h-4 w-4 mr-2" />
                Tambah Data Refund
              </Button>
            ) : undefined
          }
        >
          <BaseTable
            data={refundQuery.data?.data ?? []}
            columns={columns}
            loading={refundQuery.isLoading || (Boolean(unitTransactionId) && isLoadingParent)}
          />
        </SearchPagination>
      </div>

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Konfirmasi Hapus</DialogTitle>
            <DialogDescription className="text-sm text-slate-500">
              Unit akan diperbarui stock status nya juga.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-start space-x-2 py-4">
            <Checkbox
              id="delete-finance-refund-checkbox"
              checked={deleteFinanceRefund}
              onCheckedChange={(checked) => setDeleteFinanceRefund(Boolean(checked))}
              className="mt-0.5"
            />
            <label htmlFor="delete-finance-refund-checkbox" className="text-sm font-medium cursor-pointer leading-tight">
              Hapus Data Finance Refund {isPurchase ? 'Beli' : 'Jual'}
            </label>
          </div>
          <DialogFooter className="mt-4 sm:justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleteMutation.isPending}>
              Batal
            </Button>
            <Button type="button" variant="destructive" onClick={() => void handleConfirmDelete()} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? 'Menghapus...' : 'Hapus'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
