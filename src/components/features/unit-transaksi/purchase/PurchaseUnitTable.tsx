'use client';

import { useCallback, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Eye, MoreVertical, Pencil, Plus, Trash2, Info } from 'lucide-react';
import { UnitTransactionItem } from '@/@types/unit-transaction.types';
import { useRouter } from 'next/router';
import { toast } from 'sonner';
import { useBulkDeleteUnitItem, useDeleteUnitItem, usePurchaseUnitItems } from '@/hooks/useUnitTransactionItem';
import { useTypeUnits } from '@/hooks/useTypeUnit';
import { useUnitItemDetailsByTransactionId } from '@/hooks/useUnitItemDetail';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { FilteredCurrency } from '@/components/ui/filtered-currency';
import { ReferenceLink } from '@/components/ui/reference-link';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { SearchPagination } from '@/components/ui/search-pagination';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { getUsdCostsFromItem } from '@/utils/payment-helpers';
import { resolveResourceUuid } from '@/lib/utils';
import UnitTransactionSummaryFooter from '../UnitTransactionSummaryFooter';

interface Props {
  purchaseId: string;
  slug: string;
  isPaid?: boolean;
  canEdit: boolean;
  canDelete: boolean;
  isUsdTransaction?: boolean;
  readOnly?: boolean;
  initialItems?: UnitTransactionItem[];
  hideWrapper?: boolean;
}

export default function PurchaseUnitTable({
  purchaseId,
  slug,
  isPaid,
  canEdit,
  canDelete,
  isUsdTransaction,
  readOnly = false,
  initialItems,
  hideWrapper = false,
}: Props) {
  const router = useRouter();
  const routePurchaseId = typeof router.query.id === 'string' ? router.query.id : purchaseId;
  const { data, isLoading, isError } = usePurchaseUnitItems(initialItems ? undefined : purchaseId);
  const { data: typeUnits } = useTypeUnits();
  const { data: allDetails = [] } = useUnitItemDetailsByTransactionId(readOnly ? undefined : purchaseId);
  const deleteMutation = useDeleteUnitItem();
  const bulkDeleteMutation = useBulkDeleteUnitItem();

  const [unitToDelete, setUnitToDelete] = useState<string | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(25);

  const items: UnitTransactionItem[] = useMemo(
    () => initialItems ?? data?.data ?? [],
    [initialItems, data?.data],
  );
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const pagedData = useMemo(() => {
    const start = (currentPage - 1) * perPage;
    return items.slice(start, start + perPage);
  }, [currentPage, perPage, items]);

  const hasIncompleteDetails = useMemo(() => {
    return items.some((item) => {
      const itemDetails = allDetails.filter((d) => String(d.unit_transaction_item_id) === String(item.id));
      return itemDetails.length !== Number(item.qty_total ?? 0);
    });
  }, [items, allDetails]);

  const getUnitTypeName = useCallback((id?: string | number, fallbackName?: string) => {
    if (fallbackName) return fallbackName;
    if (!id) return '-';
    return typeUnits?.data?.find((type) => String(type.id) === String(id))?.name ?? String(id);
  }, [typeUnits]);

  // DELETE HANDLER
  const handleDeleteConfirm = async () => {
    if (!unitToDelete) return;
    try {
      await deleteMutation.mutateAsync({ id: unitToDelete, purchaseId });
      toast.success('Unit item berhasil dihapus');
      setSelectedIds((prev) => { const next = new Set(prev); next.delete(unitToDelete); return next; });
      setUnitToDelete(null);
    } catch {
      toast.error('Gagal menghapus unit item');
    }
  };

  const handleBulkDeleteConfirm = async () => {
    const ids = items
      .filter((item) => selectedIds.has(String(item.id)))
      .map((item) => resolveResourceUuid(item))
      .filter(Boolean);
    if (ids.length === 0) {
      toast.error('Pilih minimal satu item untuk dihapus');
      return;
    }
    try {
      await bulkDeleteMutation.mutateAsync({ ids, purchaseId });
      toast.success(`${ids.length} unit item berhasil dihapus`);
      setSelectedIds(new Set());
      setBulkDeleteOpen(false);
    } catch {
      toast.error('Gagal menghapus beberapa unit item');
    }
  };

  // ACTIONS
  const handleDetail = useCallback((unitId: string) => {
    router.push(`/dashboard/${slug}/transaksi/pembelian-unit/${encodeURIComponent(routePurchaseId)}/unit/${encodeURIComponent(unitId)}`);
  }, [router, slug, routePurchaseId]);

  const handleEdit = useCallback((unitId: string) => {
    router.push(`/dashboard/${slug}/transaksi/pembelian-unit/${encodeURIComponent(routePurchaseId)}/unit/${encodeURIComponent(unitId)}/edit`);
  }, [router, slug, routePurchaseId]);

  const isUsd = Boolean(
    isUsdTransaction ??
    (items.length > 0 && items.some(item => (item as any).is_usd_transaction || (item.price_usd && Number(item.price_usd) > 0) || (item.price_per_unit_usd && Number(item.price_per_unit_usd) > 0)))
  );

  const columns: ColumnDef<UnitTransactionItem>[] = useMemo(() => {
    if (isUsd) {
      return [
        {
          header: 'Tipe Unit',
          cell: (item) => {
            const typeName = getUnitTypeName(item.unit_type_id, (item as { unit_type?: { name?: string } }).unit_type?.name);
            return (
              <ReferenceLink target='_blank' href={`/dashboard/${slug}/master-data/tipe-unit?search=${typeName}`}>
                {typeName}
              </ReferenceLink>
            );
          },
        },
        {
          header: 'QTY',
          alignment: 'left',
          className: 'w-[100px] font-semibold',
          cell: (item) => item.qty_total + " Unit",
        },
        {
          header: 'Harga Beli (USD)',
          alignment: 'left',
          cell: (item) => {
            const qty = Number(item.qty_total ?? 1);
            const unitUsdPrice = Number(item.price_per_unit_usd ?? 0) > 0
              ? Number(item.price_per_unit_usd)
              : (Number(item.price_usd ?? 0) > 0 ? Number(item.price_usd) / Math.max(1, qty) : 0);
            const discountUsdNominal = Number(item.price_usd_discount ?? (item as any).price_discount_usd ?? (item as any).usd_discount ?? 0);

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
            const discountUsdNominal = Number(item.price_usd_discount ?? (item as any).price_discount_usd ?? (item as any).usd_discount ?? 0);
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
                <DropdownMenuItem onClick={() => !isPaid && handleEdit(item.id)} disabled={!canEdit || isPaid}>
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleDetail(item.id)}>
                  Detail / Kelola Unit
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-red-600 focus:text-red-600 focus:bg-red-50"
                  onClick={() => !isPaid && setUnitToDelete(item.id)}
                  disabled={!canDelete || isPaid}
                >
                  Hapus
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ),
        },
      ];
    }

    return [
      {
        header: 'Tipe Unit',
        cell: (item) => {
          const typeName = getUnitTypeName(item.unit_type_id, (item as { unit_type?: { name?: string } }).unit_type?.name);
          return (
            <ReferenceLink target='_blank' href={`/dashboard/${slug}/master-data/tipe-unit?search=${typeName}`}>
              {typeName}
            </ReferenceLink>
          );
        },
      },
      {
        header: 'QTY',
        alignment: 'left',
        className: 'w-[100px] font-semibold',
        cell: (item) => item.qty_total + " Unit",
      },
      {
        header: 'Harga Beli',
        alignment: 'left',
        cell: (item) => {
          const qty = Number(item.qty_total ?? 1);
          const unitIdrPrice = Number(item.price ?? 0);

          const unitUsdPrice = Number(item.price_per_unit_usd ?? 0) > 0
            ? Number(item.price_per_unit_usd)
            : (Number(item.price_usd ?? 0) > 0 ? Number(item.price_usd) / Math.max(1, qty) : 0);

          const idrDiscount = Number(item.price_discount ?? (item as any).discount ?? 0);
          const usdDiscount = Number(item.price_usd_discount ?? (item as any).price_discount_usd ?? (item as any).usd_discount ?? 0);

          return (
            <div className="text-left">
              <FilteredCurrency idr={unitIdrPrice} usd={unitUsdPrice} />
              {idrDiscount > 0 && (
                <span className="block text-[11px] text-emerald-600 font-medium">
                  Diskon: {currenciesFormat('idr', idrDiscount)}
                </span>
              )}
              {usdDiscount > 0 && (
                <span className="block text-[11px] text-amber-600 font-medium">
                  Diskon USD: {currenciesFormat('usd', usdDiscount)}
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
        className: 'font-semibold',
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
            (Number(item.dpp_total_price ?? 0) +
              Number(item.ppn_total_price ?? 0) +
              Number(item.bbn_price ?? 0) +
              Number(item.expedition_fee ?? 0) +
              Number(item.other_fee ?? 0))
          );
          const usdSubtotal = Number(item.price_usd ?? 0) > 0
            ? Number(item.price_usd)
            : (Number(item.price_per_unit_usd ?? 0) * Number(item.qty_total ?? 1));

          return <FilteredCurrency idr={idrSubtotal} usd={usdSubtotal} />;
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
              <DropdownMenuItem onClick={() => !isPaid && handleEdit(resolveResourceUuid(item))} disabled={!canEdit || isPaid}>
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleDetail(resolveResourceUuid(item))}>
                Detail / Kelola Unit
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-red-600 focus:text-red-600 focus:bg-red-50"
                onClick={() => !isPaid && setUnitToDelete(resolveResourceUuid(item))}
                disabled={!canDelete || isPaid}
              >
                Hapus
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ];
  }, [isUsd, slug, canEdit, canDelete, isPaid, getUnitTypeName, handleDetail, handleEdit]);

  const visibleColumns = useMemo(
    () => (readOnly ? columns.filter((col) => col.header !== 'Aksi') : columns),
    [columns, readOnly],
  );

  const tableContent = (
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
        readOnly ? undefined : (
          <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
            <Button
              variant="error"
              disabled={selectedIds.size === 0 || bulkDeleteMutation.isPending && isPaid || !canDelete}
              onClick={() => !isPaid && setBulkDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Bulk Delete ({selectedIds.size})
            </Button>
            <Button
              onClick={() => !isPaid && router.push(`/dashboard/${slug}/transaksi/pembelian-unit/${encodeURIComponent(routePurchaseId)}/create-unit`)}
              className="btn-primary!"
              disabled={isPaid || !canEdit}>
              <Plus className="h-4 w-4 mr-2" />
              Tambah Data Unit
            </Button>
          </div>
        )
      }
    >
      <BaseTable
        data={pagedData}
        columns={visibleColumns}
        loading={!initialItems && (isLoading || isError)}
        showCheckbox={!readOnly}
        selectedIds={selectedIds}
        onSelectedIdsChange={setSelectedIds}
        footer={
          <UnitTransactionSummaryFooter
            items={items}
            showCheckbox={!readOnly}
            hasActions={!readOnly}
            isUsd={isUsd}
          />
        }
      />
    </SearchPagination>
  );

  if (hideWrapper) {
    return tableContent;
  }

  return (
    <div className="space-y-4">
      {!readOnly && !isPaid ? (
        <div className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50/50 px-4 py-3 text-sm text-slate-800 animate-in fade-in duration-200">
          <Info className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-slate-900">Menunggu Pembayaran Lunas</p>
            <p className="text-xs mt-0.5 text-slate-600">
              Tombol Terima Barang akan aktif setelah pembayaran lunas.
            </p>
          </div>
        </div>
      ) : !readOnly && hasIncompleteDetails ? (
        <div className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50/50 px-4 py-3 text-sm text-slate-800 animate-in fade-in duration-200">
          <Info className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-slate-900">Detail Unit Belum Lengkap</p>
            <p className="text-xs mt-0.5 text-slate-600">
              Beberapa tipe unit belum memiliki detail unit (Warna, No Rangka, No Mesin) yang lengkap.
              Silakan klik menu <span className="font-semibold">Aksi &gt; Detail / Kelola Unit</span> pada baris item untuk melengkapi detailnya sebelum melakukan Terima Barang.
            </p>
          </div>
        </div>
      ) : null}

      <div className="rounded-md border bg-white overflow-hidden">
        <CollapsibleBox title="Detail Pembelian Unit" description='Rincian lengkap unit yang dibeli'>
          <div className="p-6">
            {tableContent}
          </div>
        </CollapsibleBox>
      </div>

      {/* Delete single */}
      <AlertDialog open={!!unitToDelete} onOpenChange={() => setUnitToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus data unit?</AlertDialogTitle>
            <AlertDialogDescription>Tindakan ini tidak dapat dibatalkan.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="bg-red-600 hover:bg-red-700">
              {deleteMutation.isPending ? 'Menghapus...' : 'Hapus'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk delete */}
      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus data unit terpilih?</AlertDialogTitle>
            <AlertDialogDescription>Tindakan ini tidak dapat dibatalkan.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleBulkDeleteConfirm} className="bg-red-600 hover:bg-red-700">
              {bulkDeleteMutation.isPending ? 'Menghapus...' : 'Hapus Semua'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
