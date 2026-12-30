import { useCallback, useMemo, useState } from 'react';

import { useRouter } from 'next/router';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Eye, MoreVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { FilteredCurrency } from '@/components/ui/filtered-currency';
import { getUsdCostsFromItem } from '@/utils/payment-helpers';
import { SalesLineItem } from '../sales.data';
import { useBulkDeleteUnitItem, useDeleteUnitItem, useSalesUnitItems } from '@/hooks/useUnitTransactionItem';
import { useTypeUnits } from '@/hooks/useTypeUnit';
import { toast } from 'sonner';
import { ReferenceLink } from '@/components/ui/reference-link';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { SearchPagination } from '@/components/ui/search-pagination';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { UnitTransactionSummaryFooter } from '@/components/features/unit-transaksi/UnitTransactionSummaryFooter';
import { resolveResourceUuid } from '@/lib/utils';

interface Props {
  lineItems: SalesLineItem[];
  salesId: string;
  onAddUnit?: () => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  isPaid?: boolean;
  isUsdTransaction?: boolean;
}

export function SalesUnitTable({ lineItems, salesId, onAddUnit, canCreate, canEdit, canDelete, isPaid, isUsdTransaction }: Props) {
  const router = useRouter();
  const { data: unitItemsData, isLoading, isError } = useSalesUnitItems(salesId);
  const { data: typeUnits } = useTypeUnits();
  const deleteMutation = useDeleteUnitItem();
  const bulkDeleteMutation = useBulkDeleteUnitItem();
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const slugQuery = router.query.slug;
  const slug = Array.isArray(slugQuery) ? slugQuery[0] : slugQuery || '';
  const routeSalesId = typeof router.query.id === 'string' ? router.query.id : salesId;
  const basePath = slug ? `/dashboard/${slug}/transaksi/penjualan-unit` : '/transaksi/penjualan-unit';

  const items = useMemo(() => {
    return unitItemsData?.data ?? lineItems.map((item) => ({
      ...item,
      id: String(item.id),
      unit_transaction_id: String(salesId),
      unit_type_id: (item as any).unit_type_id ?? undefined,
      qty_total: Number(item.qty ?? 0),
      price: Number(item.hargaJual ?? 0),
      bbn_price: Number(item.biayaBbn ?? 0),
      expedition_fee: Number(item.biayaEkspedisi ?? 0),
      other_fee: Number(item.biayaLain ?? 0),
      hpp_total_price: Number(item.hpp ?? 0),
      dpp_total_price: Number(item.dpp ?? 0),
      ppn_total_price: Number(item.ppn ?? 0),
      price_total: Number(item.price_total ?? item.jumlah ?? 0),
      price_usd: item.price_usd ? Number(item.price_usd) : undefined,
      price_per_unit_usd: item.price_per_unit_usd ? Number(item.price_per_unit_usd) : undefined,
      price_discount: item.price_discount !== undefined ? Number(item.price_discount) : undefined,
      price_usd_discount: item.price_usd_discount !== undefined ? Number(item.price_usd_discount) : (item.price_discount_usd !== undefined ? Number(item.price_discount_usd) : undefined),
    }));
  }, [unitItemsData?.data, lineItems, salesId]);
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const pagedData = useMemo(() => {
    const start = (currentPage - 1) * perPage;
    return items.slice(start, start + perPage);
  }, [currentPage, perPage, items]);

  const isUsd = Boolean(
    isUsdTransaction ?? (
      items.length > 0 && items.some((item) =>
        Boolean((item as any).is_usd_transaction || (item.price_usd && Number(item.price_usd) > 0) || (item.price_per_unit_usd && Number(item.price_per_unit_usd) > 0))
      )
    )
  );

  const getUnitTypeName = useCallback((id?: string) => {
    if (!id) return '-';
    return typeUnits?.data?.find((unitType) => String(unitType.id) === String(id))?.name ?? '-';
  }, [typeUnits]);

  const handleDeleteConfirm = async () => {
    if (!deleteId) return;
    try {
      await deleteMutation.mutateAsync({ id: deleteId, purchaseId: salesId });
      toast.success('Unit item berhasil dihapus');
      setSelectedIds((prev) => { const next = new Set(prev); next.delete(deleteId); return next; });
      setDeleteId(null);
    } catch (error: any) {
      toast.error(error?.message || 'Gagal menghapus unit item');
    }
  };

  const handleBulkDeleteConfirm = async () => {
    const ids = items
      .filter((item) => selectedIds.has(String(item.id)))
      .map((item) => resolveResourceUuid(item))
      .filter(Boolean);
    if (ids.length === 0) {
      toast.error('Pilih minimal satu item');
      return;
    }
    try {
      await bulkDeleteMutation.mutateAsync({ ids, purchaseId: salesId });
      toast.success(`${ids.length} unit item berhasil dihapus`);
      setSelectedIds(new Set());
      setIsBulkDeleteOpen(false);
    } catch (error: any) {
      toast.error(error?.message || 'Gagal bulk delete unit item');
    }
  };

  const columns: ColumnDef<any>[] = useMemo(() => {
    if (isUsd) {
      return [
        {
          header: 'Tipe Unit',
          cell: (item) => (
            <ReferenceLink href={`/dashboard/${slug}/master/unit-type?search=${getUnitTypeName(item.unit_type_id)}`}>
              {getUnitTypeName(item.unit_type_id)}
            </ReferenceLink>
          ),
        },
        {
          header: 'QTY',
          alignment: 'left',
          className: 'w-[100px] font-semibold',
          cell: (item) => item.qty_total + ' Unit',
        },
        {
          header: 'Harga Jual (USD)',
          alignment: 'left',
          cell: (item) => {
            const qty = Number(item.qty_total ?? 1);
            const unitUsdPrice = Number(item.price_per_unit_usd ?? 0) > 0
              ? Number(item.price_per_unit_usd)
              : (Number(item.price_usd ?? 0) > 0 ? Number(item.price_usd) / Math.max(1, qty) : 0);
            const discountUsdNominal = Number(item.price_usd_discount ?? item.price_discount_usd ?? item.usd_discount ?? 0);

            return (
              <div className="text-center">
                <span>{currenciesFormat('usd', unitUsdPrice)}</span>
                {discountUsdNominal > 0 && (
                  <span className="block text-[11px] text-amber-600 font-medium">
                    Diskon: {currenciesFormat('usd', discountUsdNominal)}
                  </span>
                )}
              </div>
            );
          },
        },
        {
          header: 'Biaya Freight',
          alignment: 'left',
          cell: (item) => currenciesFormat('usd', getUsdCostsFromItem(item).freight),
        },
        {
          header: 'Biaya Box Packing',
          alignment: 'left',
          cell: (item) => currenciesFormat('usd', getUsdCostsFromItem(item).boxPacking),
        },
        {
          header: 'Biaya Administrasi',
          alignment: 'left',
          cell: (item) => currenciesFormat('usd', getUsdCostsFromItem(item).admin),
        },
        {
          header: 'Biaya Pemrosesan CKD',
          alignment: 'left',
          cell: (item) => currenciesFormat('usd', getUsdCostsFromItem(item).ckd),
        },
        {
          header: 'Biaya Switch B/L',
          alignment: 'left',
          cell: (item) => currenciesFormat('usd', getUsdCostsFromItem(item).blSwitch),
        },
        {
          header: 'Biaya Bea Cukai',
          alignment: 'left',
          cell: (item) => currenciesFormat('usd', getUsdCostsFromItem(item).customs),
        },
        {
          header: 'Biaya USD Lainnya',
          alignment: 'left',
          cell: (item) => currenciesFormat('usd', getUsdCostsFromItem(item).other),
        },
        {
          header: 'Total Biaya USD',
          alignment: 'left',
          className: 'font-semibold',
          cell: (item) => currenciesFormat('usd', getUsdCostsFromItem(item).totalUsdCost),
        },
        {
          header: 'Sub Total (USD)',
          alignment: 'left',
          className: 'font-semibold text-slate-900',
          cell: (item) => {
            const costs = getUsdCostsFromItem(item);
            const usdPrice = Number(item.price_per_unit_usd ?? 0) > 0
              ? Number(item.price_per_unit_usd)
              : (Number(item.price_usd ?? 0) > 0 ? Number(item.price_usd) / Math.max(1, Number(item.qty_total ?? 1)) : 0);
            const qty = Number(item.qty_total ?? 1);
            const discountUsdNominal = Number(item.price_usd_discount ?? item.price_discount_usd ?? item.usd_discount ?? 0);
            const baseTotal = usdPrice * qty;
            const usdDiscountTotal = usdPrice > 0 ? discountUsdNominal * qty : discountUsdNominal;
            const discountedBase = Math.max(0, baseTotal - usdDiscountTotal);
            const subtotalUsd = Number(item.price_usd_total ?? item.price_total_usd ?? (discountedBase + costs.totalUsdCost));

            return currenciesFormat('usd', subtotalUsd);
          },
        },
        {
          header: 'Aksi',
          alignment: 'left',
          sticky: 'right',
          cell: (item) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {!isPaid && (
                  <DropdownMenuItem onClick={() => router.push(`${basePath}/${encodeURIComponent(routeSalesId)}/unit/${encodeURIComponent(resolveResourceUuid(item))}/edit`)} disabled={!canEdit && isPaid}>
                    Edit
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => router.push(`${basePath}/${encodeURIComponent(routeSalesId)}/unit/${encodeURIComponent(resolveResourceUuid(item))}`)}>
                  Detail
                </DropdownMenuItem>
                {!isPaid && (
                  <DropdownMenuItem
                    className="text-red-600 focus:bg-red-50 focus:text-red-600"
                    onClick={() => !isPaid && setDeleteId(resolveResourceUuid(item))}
                    disabled={!canDelete && isPaid}
                  >
                    Hapus
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          ),
        },
      ];
    }

    return [
      {
        header: 'Tipe Unit',
        cell: (item) => (
          <ReferenceLink href={`/dashboard/${slug}/master/unit-type?search=${getUnitTypeName(item.unit_type_id)}`}>
            {getUnitTypeName(item.unit_type_id)}
          </ReferenceLink>
        ),
      },
      {
        header: 'QTY',
        alignment: 'left',
        className: 'w-[80px]',
        cell: (item) => item.qty_total + ' Unit',
      },
      {
        header: 'Harga Jual',
        alignment: 'left',
        cell: (item) => {
          const unitIdrPrice = Number(item.price ?? 0);
          const idrDiscount = Number(item.price_discount ?? item.discount ?? 0);

          return (
            <div className="text-left">
              <span>{currenciesFormat('idr', unitIdrPrice)}</span>
              {idrDiscount > 0 && (
                <span className="block text-[11px] text-emerald-600 font-medium">
                  Diskon: {currenciesFormat('idr', idrDiscount)}
                </span>
              )}
            </div>
          );
        },
      },
      {
        header: 'Biaya BBN',
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.bbn_price),
      },
      {
        header: 'Biaya Ekspedisi',
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.expedition_fee),
      },
      {
        header: 'Biaya Lainnya',
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.other_fee),
      },
      {
        header: 'DPP Total',
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.dpp_total_price),
      },
      {
        header: 'PPN Total',
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.ppn_total_price),
      },
      {
        header: 'Sub Total',
        alignment: 'left',
        className: 'font-semibold text-slate-900',
        cell: (item) => {
          const idrSubtotal = Number(
            item.price_total ??
            ((item.dpp_total_price ?? 0) +
              (item.ppn_total_price ?? 0) +
              (item.bbn_price ?? 0) +
              (item.expedition_fee ?? 0) +
              (item.other_fee ?? 0))
          );
          return currenciesFormat('idr', idrSubtotal);
        },
      },
      {
        header: 'Aksi',
        alignment: 'left',
        sticky: 'right',
        cell: (item) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {!isPaid && (
                <DropdownMenuItem onClick={() => router.push(`${basePath}/${encodeURIComponent(routeSalesId)}/unit/${encodeURIComponent(resolveResourceUuid(item))}/edit`)} disabled={!canEdit && isPaid}>
                  Edit
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => router.push(`${basePath}/${encodeURIComponent(routeSalesId)}/unit/${encodeURIComponent(resolveResourceUuid(item))}`)}>
                Detail
              </DropdownMenuItem>
              {!isPaid && (
                <DropdownMenuItem
                  className="text-red-600 focus:bg-red-50 focus:text-red-600"
                  onClick={() => !isPaid && setDeleteId(resolveResourceUuid(item))}
                  disabled={!canDelete && isPaid}
                >
                  Hapus
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ];
  }, [isUsd, slug, canEdit, canDelete, basePath, routeSalesId, router, getUnitTypeName, isPaid]);

  return (
    <div className="space-y-4">
      <CollapsibleBox title="Detail Penjualan Unit" description="Rincian lengkap unit yang dijual">
        <div className="p-6">
          <SearchPagination
            page={currentPage}
            perPage={perPage}
            total={items.length}
            lastPage={totalPages}
            onPageChange={setCurrentPage}
            onPerPageChange={(val) => {
              setPerPage(val);
              setCurrentPage(1);
            }}
            actions={
              <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
                {canDelete && (
                  <Button
                    variant="error"
                    disabled={selectedIds.size === 0 || bulkDeleteMutation.isPending || isPaid || !canCreate}
                    onClick={() => !isPaid ? setIsBulkDeleteOpen(true) : undefined}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Bulk Delete ({selectedIds.size})
                  </Button>
                )}
                {onAddUnit && canCreate && (
                  <Button
                    onClick={!isPaid ? onAddUnit : undefined}
                    className="btn-primary!"
                    disabled={isPaid}>
                    <Plus className="h-4 w-4 mr-2" />
                    Tambah Data Unit
                  </Button>
                )}
              </div>
            }
          >
            <BaseTable
              data={pagedData}
              columns={columns}
              loading={isLoading || isError}
              showCheckbox={!isPaid}
              selectedIds={selectedIds}
              onSelectedIdsChange={setSelectedIds}
              footer={
                <UnitTransactionSummaryFooter
                  items={items}
                  showCheckbox={!isPaid}
                  hasActions
                  isUsd={isUsd}
                />
              }
            />
          </SearchPagination>
        </div>
      </CollapsibleBox>

      {/* Delete single */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus data unit?</AlertDialogTitle>
            <AlertDialogDescription>Tindakan ini tidak dapat dibatalkan.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={handleDeleteConfirm}>
              {deleteMutation.isPending ? 'Menghapus...' : 'Hapus'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk delete */}
      <AlertDialog open={isBulkDeleteOpen} onOpenChange={setIsBulkDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus data unit terpilih?</AlertDialogTitle>
            <AlertDialogDescription>Tindakan ini tidak dapat dibatalkan.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={handleBulkDeleteConfirm}>
              {bulkDeleteMutation.isPending ? 'Menghapus...' : 'Hapus Semua'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
