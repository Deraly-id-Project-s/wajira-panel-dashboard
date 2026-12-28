'use client';


import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PurchaseDetailCards } from '@/components/features/unit-transaksi/purchase/PurchaseDetailCards';
import PurchaseUnitTable from '@/components/features/unit-transaksi/purchase/PurchaseUnitTable';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { usePurchaseById, useUnitTransactionTypeDetails, useUpdateUnitTransactionDocumentArchive } from '@/hooks/useUnitTransaction';
import { useUnitBillings, useCurrentBilling, useBillingHistory, useUpdateBillingIsPaid } from '@/hooks/useUnitBilling';
import { usePurchaseUnitItems } from '@/hooks/useUnitTransactionItem';
import { useTypeUnits } from '@/hooks/useTypeUnit';
import { unitItemDetailService } from '@/services/unitItemDetail.service';
import { warehouseActivityService } from '@/services/warehouseActivity.service';
import { CreditCard, AlertTriangle, CheckCircle2, Info, Edit, Warehouse, Printer, RotateCcw, MoreVertical } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import { TextTruncate } from '@/components/ui/text-truncate';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CopyBox } from '@/components/ui/copy-box';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { cn, resolveFirstResourceUuid, resolveResourceUuid } from '@/lib/utils';
import { useRefundList } from '@/hooks/useRefundAdministrasi';
import type { UnitTransactionRefund } from '@/@types/refund.type';
import type { DocumentArchive } from '@/@types/document-archive.types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatDate } from '@/lib/utils/format';
import { LoadingState } from '@/components/ui/loading-state';
import { UnitTypeDetailTable } from '@/components/features/unit-transaksi/UnitTypeDetailTable';
import { useDocumentTemplate } from '@/hooks/useDocumentTemplate';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { useCompany } from '@/contexts/CompanyContext';
import { useReportTemplatePrint } from '@/hooks/useReportTemplatePrint';
import { ReportTemplatePrintDialog } from '@/components/ui/report-template-print-dialog';
import { ReportArchiveAction } from '@/components/features/report-archive/ReportArchiveAction';
import type { ReportArchiveColumn } from '@/lib/report-archive';
import { resolveCompanyId, getLetterheadByCompanyId, getCompanyName } from '@/lib/print-letterhead';
import PurchasePrintDocument from '@/components/features/unit-transaksi/purchase/PurchasePrintDocument';
import { getUnitTransactionRemainingAmount, isUnitUsdTransaction } from '@/utils/payment-helpers';

const readApiError = (error: any): string => {
  const details = error?.details ?? error?.response?.data?.errors;
  if (typeof details === 'string' && details.trim()) return details;

  if (details && typeof details === 'object') {
    const text = Object.entries(details)
      .map(([field, value]) => `${field}: ${Array.isArray(value) ? value[0] : String(value)}`)
      .join(', ')
      .trim();
    if (text) return text;
  }

  return error?.response?.data?.message || error?.message || 'Unexpected server error';
};

export default function PurchaseDetailPage() {
  const router = useRouter();
  const { hasPermission } = usePermissionGuard();
  const canEdit = hasPermission('transaction:edit');
  const canDelete = hasPermission('transaction:delete');

  const { slug, id } = router.query;
  const { data: purchase, isLoading, isError, refetch: refetchPurchase } = usePurchaseById(id as string);
  const { data: documentTemplate } = useDocumentTemplate(purchase?.documentTemplateId ?? null);
  const { data: billings = [] } = useUnitBillings(purchase?.uuid);
  const { data: currentBilling, isLoading: billingLoading } = useCurrentBilling(String(purchase?.uuid ?? ''));
  const billingId = String(currentBilling?.id ?? '');
  const { data: billingHistories = [], isLoading: historyLoading } = useBillingHistory(billingId || undefined, String(purchase?.uuid ?? ''));
  const { data: unitItemsResponse, isLoading: unitItemsLoading } = usePurchaseUnitItems(purchase?.uuid);
  const updateBillingIsPaid = useUpdateBillingIsPaid();
  const { data: typeUnits } = useTypeUnits();
  const { data: refundResponse, isLoading: refundLoading } = useRefundList({
    unit_transaction_id: String(purchase?.uuid ?? id ?? ''),
    perPage: 50,
  });
  const refundList = useMemo(() => {
    if (purchase?.unit_transaction_refunds && Array.isArray(purchase.unit_transaction_refunds) && purchase.unit_transaction_refunds.length > 0) {
      return purchase.unit_transaction_refunds;
    }
    return refundResponse?.data ?? [];
  }, [purchase?.unit_transaction_refunds, refundResponse?.data]);

  const [isMarkAsPaidDialogOpen, setIsMarkAsPaidDialogOpen] = useState(false);
  const [isReceiveDialogOpen, setIsReceiveDialogOpen] = useState(false);
  const [isWarehouseProcessing, setIsWarehouseProcessing] = useState(false);

  useEffect(() => {
    if (!isLoading && purchase && purchase?.type !== 'purchase') {
      router.push(`/dashboard/${slug}/transaksi/pembelian-unit`);
    }
  }, [purchase, isLoading, router, slug]);

  const billingSummary = purchase?.billing_summary;
  const totalTagihan = Number(billingSummary?.grand_total ?? purchase?.unit_transaction_bruto_total ?? purchase?.unit_transaction_item_bruto_total ?? 0);
  const totalPaid = Number(billingSummary?.total_paid ?? billings.reduce(
    (acc: number, item: any) => acc + Number(item.bca_payment ?? 0) + Number(item.cash_payment ?? 0) + Number(item.bca_payment_2 ?? 0),
    0,
  ));
  const hasPaidBilling = billings.some((item: any) => Boolean(item.is_paid));
  const isPaid = billingSummary?.is_paid ?? (hasPaidBilling || (totalPaid >= totalTagihan && totalTagihan > 0));
  const isRefunded = purchase?.has_refund_transaction;

  const receiveButtonText = useMemo(() => {
    if (isWarehouseProcessing) return 'Memproses...';
    if (purchase?.warehouse_activity?.state === 'done') return 'Selesai Diproses';
    if (purchase?.warehouse_activity?.state === 'process') return 'Sedang Diproses';
    if (purchase?.warehouse_activity?.state === 'draft') return 'Proses Penerimaan';
    if (purchase?.warehouse_activity) return 'Sudah Diproses';
    return 'Proses Barang';
  }, [isWarehouseProcessing, purchase?.warehouse_activity]);
  const canReceive = isPaid
    && purchase?.isUnitTypeDetailValid === true
    && receiveButtonText === 'Proses Barang';
  const unitItems = useMemo(() => unitItemsResponse?.data ?? [], [unitItemsResponse?.data]);
  const resolvedBillingHistories =
    billingHistories.length > 0
      ? billingHistories
      : (purchase?.unit_transaction_billing?.unit_transaction_billing_histories ?? []).map((history) => ({
        id: String(history.id ?? ''),
        unit_transaction_billing_id: String(history.unit_transaction_billing_id ?? purchase?.unit_transaction_billing?.id ?? ''),
        unit_transaction_id: purchase?.uuid,
        payment_proof: history.payment_proof ?? null,
        bca_payment_amount: Number((history as any).bca_payment_amount ?? (history as any).bca_payment ?? 0),
        cash_payment_amount: Number((history as any).cash_payment_amount ?? (history as any).cash_payment ?? 0),
        bca_payment_usd_amount: Number((history as any).bca_payment_usd_amount ?? (history as any).bca_payment_2 ?? 0),
        payment_at: String(history.payment_at ?? ''),
        note: history.note,
        created_at: history.created_at,
        updated_at: history.updated_at,
        cashes: (history as any).cashes,
      }));

  const { companyId, companies } = useCompany();
  const resolvedCompanyId = resolveCompanyId(slug, companyId) || 1;
  const selectedPrintBackground = getLetterheadByCompanyId(resolvedCompanyId);
  const templatePrint = useReportTemplatePrint(selectedPrintBackground);

  const companyName = useMemo(() => {
    const found = companies.find((c) => c.id === resolvedCompanyId || c.slug === slug);
    return found?.name ? found.name.toUpperCase() : getCompanyName(resolvedCompanyId);
  }, [companies, resolvedCompanyId, slug]);

  const detailsQuery = useUnitTransactionTypeDetails(resolveResourceUuid(purchase) || (id ? String(id) : undefined), { page: 1, perPage: 1000 });
  const detailsList = useMemo(() => {
    const list = detailsQuery.data?.data ?? [];
    return list.map((item) => ({
      id: item.id,
      unit_transaction_item_id: item.unit_transaction_item_id,
      code: '',
      created_at: item.created_at,
      unit_type_name: item.unit_transaction_item?.unit_type?.name ?? '',
      color: item.color ?? '-',
      machine_number: item.machine_number ?? '-',
      chassis_number: item.chassis_number ?? '-',
      in_stock: item.in_stock,
      is_forecast: item.is_forecast,
      is_sold_unit: item.is_sold_unit,
      status: item.status ?? '',
      stock_state: item.stock_state ?? '-',
      price: item.unit_transaction_item?.price ?? item.unit_transaction_item?.unit_type?.buy_price ?? 0,
      price_usd: item.unit_transaction_item?.price_usd ?? undefined,
      unit_transaction_bruto_total: 0,
      unit_transaction_item_total_hpp: 0,
      unit_transaction_item_total_dpp: 0,
      unit_transaction_item_total_ppn: 0,
      unit_transaction_item_bruto_total: 0,
      transaction_bbn_total: 0,
      transaction_other_fee: 0,
      expedition_fee_total: 0,
      person: {
        id: String(item.person?.id ?? ''),
        name: item.person?.name ?? '',
      },
      warehouse_sub_block: {
        id: item.warehouse_sub_block?.id ?? '',
        name: item.warehouse_sub_block?.name ?? '',
      },
    }));
  }, [detailsQuery.data?.data]);

  const activeDocumentTemplate = templatePrint.selectedTemplate || documentTemplate || null;

  const handleOpenPrint = () => {
    templatePrint.setSelectedTemplateId(
      purchase?.documentTemplateId ? String(purchase.documentTemplateId) : null
    );
    templatePrint.setIsDialogOpen(true);
  };

  useEffect(() => {
    if (router.query.print === 'true' && !isLoading && (purchase?.documentTemplateId || templatePrint.selectedTemplateId)) {
      setTimeout(() => {
        window.print();
      }, 800);
    }
  }, [router.query.print, isLoading, purchase, templatePrint.selectedTemplateId]);

  const isUsdTransaction = isUnitUsdTransaction(purchase);
  const updateDocArchive = useUpdateUnitTransactionDocumentArchive();

  const archiveColumns = useMemo<ReportArchiveColumn[]>(
    () => [
      { key: 'unit_type_name', label: 'Tipe Unit', width: 22 },
      { key: 'color', label: 'Warna', width: 14 },
      { key: 'chassis_number', label: 'No Rangka', width: 22 },
      { key: 'machine_number', label: 'No Mesin', width: 22 },
      {
        key: 'price',
        label: isUsdTransaction ? 'Harga (USD)' : 'Harga',
        align: 'right',
        format: isUsdTransaction ? 'number' : 'currency',
        width: 20,
      },
    ],
    [isUsdTransaction]
  );

  const archiveRows = useMemo(() => {
    if (detailsList.length > 0) {
      return detailsList;
    }
    return unitItems.map((item: any, idx: number) => ({
      id: item.id || idx,
      unit_type_name: item.unit_type?.name ?? '-',
      color: '-',
      chassis_number: '-',
      machine_number: '-',
      price: Number(item.price || 0),
    }));
  }, [detailsList, unitItems]);

  const archiveTotals = useMemo(
    () => [
      {
        key: 'price',
        value: totalTagihan,
        format: (isUsdTransaction ? 'number' : 'currency') as 'currency' | 'number',
        label: 'Total',
        alignment: 'left',
      },
    ],
    [totalTagihan, isUsdTransaction]
  );

  const handleArchiveSuccess = async (archive: DocumentArchive) => {
    const targetId = resolveResourceUuid(purchase) || (id ? String(id) : '');
    if (!targetId) return;
    try {
      await updateDocArchive.mutateAsync({
        id: targetId,
        documentArchiveId: Number(archive.id),
      });
      toast.success(`Arsip dokumen berhasil disimpan dan ditautkan ke transaksi (ID Arsip: ${archive.id})`);
      await refetchPurchase();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memperbarui document_archive_id pada transaksi');
    }
  };

  const historyColumns = useMemo<ColumnDef<any>[]>(
    () => [
      {
        header: 'Tanggal',
        alignment: 'left',
        cell: (history) =>
          history.payment_at
            ? formatDate(history?.payment_at)
            : '-',
      },
      {
        header: 'Keterangan Bayar',
        alignment: 'left',
        cell: (history) => (
          <TextTruncate text={history?.note ?? '-'} maxLength={20} className="break-all" />
        ),
      },
      ...(isUsdTransaction
        ? [
          {
            header: 'Nominal Pembayaran BCA USD',
            alignment: 'left' as const,
            cell: (history: any) => {
              const usdPayment = Number(history.bca_payment_usd_amount ?? 0);
              return usdPayment > 0 ? `$ ${usdPayment.toLocaleString('id-ID')}` : '-';
            },
          },
        ]
        : [
          {
            header: 'Nominal Pembayaran BCA IDR',
            alignment: 'left' as const,
            cell: (history: any) => {
              const bcaPayment = Number(history.bca_payment_amount ?? 0);
              return bcaPayment > 0 ? `Rp ${bcaPayment.toLocaleString('id-ID')}` : '-';
            },
          },
          {
            header: 'Nominal Pembayaran CASH IDR',
            alignment: 'left' as const,
            cell: (history: any) => {
              const cashPayment = Number(history.cash_payment_amount ?? 0);
              return cashPayment > 0 ? `Rp ${cashPayment.toLocaleString('id-ID')}` : '-';
            },
          },
        ]),
    ],
    [isUsdTransaction]
  );

  const currencyCode = isUsdTransaction ? 'usd' : 'idr';

  const refundColumns = useMemo<ColumnDef<UnitTransactionRefund>[]>(
    () => [
      {
        header: 'Tanggal Refund',
        alignment: 'left',
        accessorKey: 'refund_date',
        sortable: true,
        cell: (refund) => formatDate(refund?.refund_date),
      },
      {
        header: 'Kode Refund',
        alignment: 'left',
        accessorKey: 'code',
        sortable: true,
        cell: (refund) => <CopyBox text={refund?.code || '-'} />,
      },
      {
        header: 'Nominal Refund',
        alignment: 'left',
        accessorKey: 'refund_amount',
        sortable: true,
        cell: (refund) => {
          const itemCurrency = refund?.is_usd_transaction ? 'usd' : currencyCode;
          return currenciesFormat(itemCurrency, Number(refund?.refund_amount || 0));
        },
      },
      {
        header: 'Total Dibayar',
        alignment: 'left',
        cell: (refund) => {
          const itemCurrency = refund?.is_usd_transaction ? 'usd' : currencyCode;
          const totalPaid = Number(
            refund?.total_paid ??
            (refund?.payments ? refund.payments.reduce((acc: number, p: any) => acc + Number(p.amount || 0), 0) : Math.max(0, Number(refund?.refund_amount || 0) - Number(refund?.remaining_payment ?? 0)))
          );
          return currenciesFormat(itemCurrency, totalPaid);
        },
      },
      {
        header: 'Sisa Bayar',
        alignment: 'left',
        cell: (refund) => {
          const itemCurrency = refund?.is_usd_transaction ? 'usd' : currencyCode;
          const totalPaid = Number(
            refund?.total_paid ??
            (refund?.payments ? refund.payments.reduce((acc: number, p: any) => acc + Number(p.amount || 0), 0) : Math.max(0, Number(refund?.refund_amount || 0) - Number(refund?.remaining_payment ?? 0)))
          );
          const remaining = Number(refund?.remaining_payment ?? Math.max(0, Number(refund?.refund_amount || 0) - totalPaid));
          return (
            <span className={cn(remaining > 0 && 'text-amber-600 font-semibold')}>
              {currenciesFormat(itemCurrency, remaining)}
            </span>
          );
        },
      },
      {
        header: 'Qty',
        alignment: 'left',
        cell: (refund) => {
          const qty = refund?.total_qty ?? refund?.items?.length;
          if (qty !== undefined && qty !== null) return `${qty} Unit`;
          if (refund?.is_with_stock !== undefined && refund?.is_with_stock !== null) {
            return refund.is_with_stock ? 'Dengan Stok' : 'Tanpa Stok';
          }
          return '-';
        },
      },
      {
        header: 'Status',
        alignment: 'left',
        cell: (refund) => (
          <Badge
            variant="outline"
            className={cn(
              'font-semibold',
              refund?.is_paid
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            )}
          >
            {refund?.is_paid ? 'Lunas' : 'Belum Lunas'}
          </Badge>
        ),
      },
      {
        header: 'Catatan',
        alignment: 'left',
        cell: (refund) => <TextTruncate text={refund?.note || '-'} maxLength={30} />,
      },
      {
        header: 'Aksi',
        alignment: 'left',
        sticky: 'right',
        cell: (refund) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="h-8 w-8 p-0 rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[150px] rounded-md border-slate-200 p-1.5 shadow-lg">
              <DropdownMenuItem
                onClick={() => router.push(`/dashboard/${slug}/transaksi/pembelian-unit/${encodeURIComponent(resolveResourceUuid(purchase) || String(id || ''))}/refund/${encodeURIComponent(resolveResourceUuid(refund))}`)}
                className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer"
              >
                Detail
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [currencyCode, id, purchase, router, slug]
  );

  const handleMarkAsPaid = async () => {
    const targetBillingId = resolveFirstResourceUuid(
      currentBilling,
      purchase?.unit_transaction_billing,
      billings[0],
    );
    if (!targetBillingId) {
      toast.error('Data billing tidak ditemukan pada transaksi ini.');
      return;
    }

    try {
      await updateBillingIsPaid.mutateAsync({ billingId: targetBillingId, isPaid: 'true' });
      toast.success('Transaksi berhasil ditandai sebagai Lunas.');
      setIsMarkAsPaidDialogOpen(false);
    } catch (error: any) {
      toast.error(readApiError(error));
    }
  };

  const handleReceipt = async () => {
    if (!purchase?.uuid) return;
    if (purchase.warehouse_activity) {
      setIsReceiveDialogOpen(false);
      return;
    }

    setIsWarehouseProcessing(true);
    try {
      const warehouseId = String(purchase.warehouse?.id ?? '').trim();
      const personId = String(purchase.person?.id ?? '').trim();
      const purchaseId = String(purchase?.uuid);

      if (!warehouseId) {
        toast.error('warehouse_id belum tersedia pada transaksi ini.');
        setIsReceiveDialogOpen(false);
        return;
      }
      if (!personId) {
        toast.error('person_id belum tersedia pada transaksi ini.');
        setIsReceiveDialogOpen(false);
        return;
      }
      if (unitItems.length === 0) {
        toast.error('Item transaksi belum tersedia. Tidak dapat melakukan Proses Barang.');
        setIsReceiveDialogOpen(false);
        return;
      }

      const getUnitTypeName = (typeId?: string | number) => {
        if (!typeId) return '-';
        return typeUnits?.data?.find((type) => String(type.id) === String(typeId))?.name ?? String(typeId);
      };

      const incompleteItems: string[] = [];
      const detailRows = await Promise.all(
        unitItems.map(async (item) => {
          const res = await unitItemDetailService.getDetails(String(item.id), { page: 1, perPage: 200 });
          const qty = Number(item.qty_total ?? 0);
          const detailsCount = res.data?.length ?? 0;
          if (qty !== detailsCount) {
            incompleteItems.push(`${getUnitTypeName(item.unit_type_id)} (Qty: ${qty}, Detail Terisi: ${detailsCount})`);
          }
          return res;
        }),
      );

      if (incompleteItems.length > 0) {
        toast.error(
          `Detail unit belum lengkap:\n- ${incompleteItems.join('\n- ')}\n\nSilakan klik tombol Action > Detail / Kelola Unit pada tabel di bawah untuk melengkapi nomor rangka, nomor mesin, dan warna setiap unit.`,
          { duration: 8000 }
        );
        setIsReceiveDialogOpen(false);
        return;
      }

      const detailIds = detailRows
        .flatMap((row) => row.data)
        .map((detail) => Number(detail.id ?? 0))
        .filter((value) => Number.isFinite(value) && value > 0);

      if (detailIds.length === 0) {
        toast.error('Detail unit transaksi belum tersedia. Tidak dapat melakukan Proses Barang.');
        setIsReceiveDialogOpen(false);
        return;
      }

      const description = String(`Penerimaan Stok Transaksi beli ${purchase?.code} Sebanyak ${detailIds?.length} Unit`);

      const activityId = await warehouseActivityService.createReceiptActivity({
        unitTransactionId: String(purchase.uuid),
        warehouseId,
        description,
        personId,
        unitTransactionItemId: String(unitItems[0]?.id ?? ''),
        type: 'unit-type',
      });

      await warehouseActivityService.receiptStock(activityId, detailIds);
      await refetchPurchase();

      toast.success('Stok warehouse berhasil diproses.');
      setIsReceiveDialogOpen(false);
    } catch (error: any) {
      const message = readApiError(error);
      await refetchPurchase();
      toast.error(message || 'Gagal memproses stok warehouse.');
      setIsReceiveDialogOpen(false);
    } finally {
      setIsWarehouseProcessing(false);
    }
  };

  if (isLoading || unitItemsLoading || billingLoading || historyLoading) {
    return (
      <DashboardLayout>
        <LoadingState variant="page" />
      </DashboardLayout>
    );
  }

  if (isError || !purchase) {
    return (
      <DashboardLayout>
        <div className="flex h-[50vh] flex-col items-center justify-center gap-4">
          <p className="text-muted-foreground">Pembelian tidak ditemukan</p>
          <Button size="sm" onClick={() => router.push(`/dashboard/${slug}/transaksi/pembelian-unit`)}>Kembali ke List</Button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 no-print">
        <PageHeader
          breadcrumbs={[
            { label: 'Pembelian Unit', onClick: () => router.push(`/dashboard/${slug}/transaksi/pembelian-unit`) },
            { label: 'Detail Pembelian' }
          ]}
          title="Data Pembelian"
          onBack={() => router.push(`/dashboard/${slug}/transaksi/pembelian-unit`)}
          subtitle={
            <>
              <span>Kode Beli:</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-orange-600 hover:text-orange-700">{purchase.code}</span>
              {isPaid ? (
                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold">
                  Lunas
                </Badge>
              ) : (
                <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700 font-semibold">
                  Belum Lunas
                </Badge>
              )}
              {purchase?.document_archive_id ? (
                <Badge
                  variant="outline"
                  className="border-blue-200 bg-blue-50 text-blue-700 font-semibold cursor-pointer"
                  onClick={() => router.push(`/dashboard/${slug}/master/document-archive?search=${purchase.code}`)}
                  title="Lihat di Arsip Dokumen"
                >
                  Arsip: #{purchase.document_archive_id}
                </Badge>
              ) : null}
            </>
          }
          actions={
            <>
              <Button
                size="sm"
                disabled={isPaid ? false : !canEdit}
                variant="default"
                onClick={() => router.push(`/dashboard/${slug}/transaksi/pembelian-unit/${purchase.uuid}/payment`)}>
                <CreditCard className="mr-2 h-4 w-4" />
                {isPaid ? 'Sudah Dibayar' : 'Bayar'}
              </Button>
              <Button
                size="sm"
                type="button"
                variant="success"
                disabled={
                  !canEdit
                  || isPaid
                  || getUnitTransactionRemainingAmount(purchase, unitItems, resolvedBillingHistories) !== 0
                  || updateBillingIsPaid.isPending
                  || purchase?.unit_transaction_billing == null
                }
                onClick={() => setIsMarkAsPaidDialogOpen(true)}
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                {isPaid ? 'Sudah Lunas' : 'Tandai Lunas'}
              </Button>
              <Button
                size="sm"
                variant="default"
                disabled={!canReceive || !canEdit}
                onClick={() => setIsReceiveDialogOpen(true)}
              >
                <Warehouse className="mr-2 h-4 w-4" />
                {receiveButtonText}
              </Button>
              <Button
                size="sm"
                type="button"
                variant="outline"
                onClick={handleOpenPrint}
              >
                <Printer className="mr-2 h-4 w-4" />
                Print
              </Button>
              <ReportArchiveAction
                reportTitle={`Administrasi Pembelian - ${purchase.code}`}
                archiveSourceLabel={`Pembelian ${purchase.code}`}
                defaultDocumentCode={purchase.code}
                defaultArchiveName={`Administrasi Pembelian - ${purchase.code}`}
                defaultNotes={`Diarsipkan dari Administrasi Pembelian Unit ${purchase.code} (${companyName})`}
                periodLabel={purchase.created_at ? formatDate(purchase.created_at) : '-'}
                data={archiveRows}
                columns={archiveColumns}
                totals={archiveTotals}
                companyName={companyName}
                fallbackLetterhead={selectedPrintBackground}
                onArchiveSuccess={handleArchiveSuccess}
                disabled={isLoading}
                className="text-blue-700 border-blue-200 hover:bg-blue-50"
              />
              <Button
                size="sm"
                variant="outline"
                disabled={!canEdit || isPaid}
                onClick={() => router.push(`/dashboard/${slug}/transaksi/pembelian-unit/edit/${purchase?.uuid}`)}>
                <Edit className="mr-2 h-4 w-4" />
                Edit Data
              </Button>
              {(() => {
                const isTransactionPaid = Boolean(purchase?.unit_transaction_billing?.is_paid || isPaid);
                if (!isTransactionPaid) {
                  return (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="inline-block">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled
                              className="pointer-events-none opacity-50 border-rose-200 text-rose-700 bg-rose-50"
                            >
                              <RotateCcw className="mr-2 h-4 w-4" />
                              Refund
                            </Button>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">
                          Transaksi ini belum lunas
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  );
                }
                return (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-amber-300 text-amber-700 hover:bg-amber-50"
                    onClick={() => router.push(`/dashboard/${slug}/transaksi/refund-beli?unit_transaction_id=${encodeURIComponent(resolveResourceUuid(purchase))}`)}
                  >
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Refund
                  </Button>
                );
              })()}
            </>
          }
        />

        {isRefunded ? (
          <Alert variant="warning">
            <AlertTriangle />
            <AlertTitle>Transaksi Memiliki Riwayat Refund</AlertTitle>
            <AlertDescription>
              Status stok saat ini mencakup <span className="font-mono font-medium bg-amber-100 px-1.5 py-0.5 rounded text-amber-900">inbound_return</span>.
            </AlertDescription>
          </Alert>
        ) : null}

        <PurchaseDetailCards
          data={purchase}
          billingHistories={resolvedBillingHistories}
          unitItems={unitItems}
          billingLock={{
            billingId: resolveFirstResourceUuid(currentBilling, purchase?.unit_transaction_billing, billings[0]),
            isTotalLocked: Boolean(
              currentBilling?.is_total_locked ??
              purchase?.billing_summary?.is_total_locked ??
              purchase?.unit_transaction_billing?.is_total_locked,
            ),
            lockedAt:
              currentBilling?.locked_at ??
              purchase?.billing_summary?.locked_at ??
              purchase?.unit_transaction_billing?.locked_at,
            lockedByName: currentBilling?.locked_by_user?.name ?? null,
            canEdit,
            onSuccess: async () => {
              await refetchPurchase();
            },
          }}
        />

        <PurchaseUnitTable purchaseId={resolveResourceUuid(purchase)} slug={slug as string} isPaid={isPaid} canEdit={canEdit} canDelete={canDelete} isUsdTransaction={isUsdTransaction} />

        <UnitTypeDetailTable
          transactionId={resolveResourceUuid(purchase)}
          transactionCode={purchase.code}
          transactionType="purchase"
        />

        <div className="space-y-3">
          <CollapsibleBox title="History Pembayaran" description="Rincian lengkap unit yang dibeli">
            <BaseTable
              tableId="purchase-payment-history-table"
              data={resolvedBillingHistories}
              columns={historyColumns}
              loading={historyLoading}
              headerRowClassName="bg-green-100"
            />
          </CollapsibleBox>
        </div>

        <div className="space-y-3">
          <CollapsibleBox title="Riwayat Refund" description="Rincian riwayat refund pembelian">
            <BaseTable
              tableId="purchase-refund-history-table"
              data={refundList}
              columns={refundColumns}
              loading={isLoading || (!purchase?.unit_transaction_refunds && refundLoading)}
            />
          </CollapsibleBox>
        </div>
      </div>

      {/* CONFIRMATION DIALOG TANDAI LUNAS */}
      <Dialog open={isMarkAsPaidDialogOpen} onOpenChange={setIsMarkAsPaidDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Konfirmasi Tandai Lunas</DialogTitle>
            <DialogDescription className="pt-2">
              Apakah Anda yakin ingin menandai transaksi ini sebagai <strong>Lunas</strong>?
            </DialogDescription>
            <div className="border border-slate-200 bg-slate-50 text-slate-700 text-sm rounded-md p-2 text-justify w-full">
              <div className="flex gap-2">
                <span>
                  <Info />
                </span>
                <span>
                  Proses ini akan menambah data baru pada <b>Administrasi Arus Transaksi</b> dan <b>Finance Transaksi Kas Harian</b>, dan data <b>Administrasi</b> yang sudah dibilling tidak bisa dirubah data didalamnya.
                </span>
              </div>
            </div>
          </DialogHeader>
          <DialogFooter className="mt-4 flex justify-end gap-2">
            <Button
              size="sm"
              type="button"
              variant="outline"
              onClick={() => setIsMarkAsPaidDialogOpen(false)}
              disabled={updateBillingIsPaid.isPending}
            >
              Batal
            </Button>
            <Button
              size="sm"
              type="button"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleMarkAsPaid}
              disabled={updateBillingIsPaid.isPending}
            >
              {updateBillingIsPaid.isPending ? 'Memproses...' : 'Ya, Tandai Lunas'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CONFIRMATION DIALOG Proses Barang */}
      <Dialog open={isReceiveDialogOpen} onOpenChange={setIsReceiveDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Konfirmasi Proses Barang</DialogTitle>
            <DialogDescription className="pt-2">
              Apakah Anda yakin ingin menerima barang ini?
            </DialogDescription>
            <div className="border border-slate-200 bg-slate-50 text-slate-700 text-sm rounded-md p-2 text-justify">
              <div className="flex gap-2">
                <span>
                  <Info />
                </span>
                <span>
                  Dengan klik Proses Barang maka akan <b>Masuk ke Warehouse</b>.
                </span>
              </div>
            </div>
          </DialogHeader>
          <DialogFooter className="mt-4 flex justify-end gap-2">
            <Button
              size="sm"
              type="button"
              variant="outline"
              onClick={() => setIsReceiveDialogOpen(false)}
              disabled={isWarehouseProcessing}
            >
              Batal
            </Button>
            <Button
              size="sm"
              type="button"
              className="bg-blue-600 hover:bg-blue-700 text-white"
              onClick={handleReceipt}
              disabled={isWarehouseProcessing}
            >
              {isWarehouseProcessing ? 'Memproses...' : 'Ya, Proses Barang'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {activeDocumentTemplate && (
        <div className="accounting-print-root hidden print:block [&_.print-letter-page]:!relative [&_.print-letter-page]:!top-auto [&_.print-letter-page]:!left-auto [&_.print-letter-page]:!break-after-page [&_.print-letter-page:last-child]:!break-after-avoid" aria-hidden="true">
          <PurchasePrintDocument
            purchase={purchase}
            items={detailsList}
            letterheadUrl={selectedPrintBackground}
            companyName={companyName}
            documentTemplate={activeDocumentTemplate}
            hideControls
          />
        </div>
      )}

      <ReportTemplatePrintDialog
        open={templatePrint.isDialogOpen}
        onOpenChange={templatePrint.setIsDialogOpen}
        selectedTemplateId={templatePrint.selectedTemplateId}
        onTemplateChange={templatePrint.setSelectedTemplateId}
        onPrint={templatePrint.printWithSelectedTemplate}
        isPreparingPrint={templatePrint.isPreparingPrint}
        reportName="administrasi pembelian"
      />
    </DashboardLayout>
  );
}
