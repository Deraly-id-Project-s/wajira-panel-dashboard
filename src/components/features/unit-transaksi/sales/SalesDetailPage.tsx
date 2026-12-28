'use client';


import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { SalesDetailCards } from '@/components/features/unit-transaksi/sales/detail/SalesDetailCards';
import { SalesUnitTable } from '@/components/features/unit-transaksi/sales/detail/SalesUnitTable';
import { toast } from 'sonner';
import { useSalesById } from '@/hooks/useSales';
import { useCurrentBilling, useBillingHistory, useUpdateBillingIsPaid, useUnitBillings } from '@/hooks/useUnitBilling';
import { mapSalesDetailToUI } from '@/services/sales.mapper';
import { warehouseActivityService } from '@/services/warehouseActivity.service';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import { useQueryClient } from '@tanstack/react-query';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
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
import { useCompany } from '@/contexts/CompanyContext';
import { CreditCard, AlertTriangle, CheckCircle2, Info, Edit, Printer, RotateCcw, MoreVertical } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { TextTruncate } from '@/components/ui/text-truncate';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CopyBox } from '@/components/ui/copy-box';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { cn, isValidParamId, resolveFirstResourceUuid, resolveResourceUuid } from '@/lib/utils';
import { useRefundList } from '@/hooks/useRefundAdministrasi';
import type { UnitTransactionRefund } from '@/@types/refund.type';
import { UnitTypeDetailTable } from '@/components/features/unit-transaksi/UnitTypeDetailTable';
import { useDocumentTemplate } from '@/hooks/useDocumentTemplate';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { useReportTemplatePrint } from '@/hooks/useReportTemplatePrint';
import { ReportTemplatePrintDialog } from '@/components/ui/report-template-print-dialog';
import { ReportArchiveAction } from '@/components/features/report-archive/ReportArchiveAction';
import type { ReportArchiveColumn } from '@/lib/report-archive';
import type { DocumentArchive } from '@/@types/document-archive.types';
import { resolveCompanyId, getLetterheadByCompanyId, getCompanyName } from '@/lib/print-letterhead';
import { useUnitTransactionTypeDetails, useUpdateUnitTransactionDocumentArchive } from '@/hooks/useUnitTransaction';
import SalesPrintDocument from '@/components/features/unit-transaksi/sales/SalesPrintDocument';
import { getUnitTransactionRemainingAmount, isUnitUsdTransaction } from '@/utils/payment-helpers';

export default function SalesDetailPage() {
  const router = useRouter();
  const { hasPermission } = usePermissionGuard();
  const canEdit = hasPermission('transaction:edit');
  const canDelete = hasPermission('transaction:delete');
  const canCreate = hasPermission('transaction:create');

  const { slug, id } = router.query;
  const rawId = Array.isArray(id) ? id[0] : id;
  const pathParts = useMemo(
    () =>
      String(router.asPath ?? '')
        .split('?')[0]
        .split('/')
        .filter(Boolean),
    [router.asPath]
  );
  const fallbackSalesId = useMemo(() => {
    const idx = pathParts.indexOf('penjualan-unit');
    if (idx !== -1 && idx + 1 < pathParts.length) {
      const seg = pathParts[idx + 1];
      if (isValidParamId(seg)) return seg;
    }
    return undefined;
  }, [pathParts]);

  const salesId = isValidParamId(rawId) ? rawId : fallbackSalesId;
  const { data: sales, isLoading, isError, refetch: refetchSales } = useSalesById(salesId);
  const { data: documentTemplate } = useDocumentTemplate(sales?.documentTemplateId ?? null);
  const { data: billings = [] } = useUnitBillings(sales?.id);
  const { data: currentBilling, isLoading: billingLoading } = useCurrentBilling(String(sales?.id ?? ''));
  const billingId = String(currentBilling?.id ?? '');
  const { data: billingHistories = [], isLoading: historyLoading } = useBillingHistory(billingId || undefined, String(sales?.id ?? ''));
  const updateBillingIsPaid = useUpdateBillingIsPaid();
  const { data: refundResponse, isLoading: refundLoading } = useRefundList({
    unit_transaction_id: String(sales?.id ?? salesId ?? ''),
    perPage: 50,
  });
  const refundList = useMemo(() => {
    if (sales?.unit_transaction_refunds && Array.isArray(sales.unit_transaction_refunds) && sales.unit_transaction_refunds.length > 0) {
      return sales.unit_transaction_refunds;
    }
    return refundResponse?.data ?? [];
  }, [sales?.unit_transaction_refunds, refundResponse?.data]);

  const [isMarkAsPaidDialogOpen, setIsMarkAsPaidDialogOpen] = useState(false);
  const [isDeliveryDialogOpen, setIsDeliveryDialogOpen] = useState(false);
  const [isWarehouseProcessing, setIsWarehouseProcessing] = useState(false);
  const { companyId, companies } = useCompany();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isLoading && sales && sales?.type !== 'sales') {
      router.push(`/dashboard/${slug}/transaksi/penjualan-unit`);
    }
  }, [sales, isLoading, router, slug]);

  const salesData = useMemo(() => {
    return sales ? mapSalesDetailToUI(sales as any) : null;
  }, [sales]);

  const basePath = slug ? `/dashboard/${slug}/transaksi/penjualan-unit` : '/transaksi/penjualan-unit';

  const billingSummary = sales?.billing_summary;
  const totalTagihan = Number(billingSummary?.grand_total ?? sales?.unit_transaction_bruto_total ?? sales?.unit_transaction_item_bruto_total ?? 0);
  const totalPaid = Number(billingSummary?.total_paid ?? billings.reduce(
    (acc: number, item: any) => acc + Number(item.bca_payment ?? 0) + Number(item.cash_payment ?? 0) + Number(item.bca_payment_2 ?? 0),
    0,
  ));
  const hasPaidBilling = billings.some((item: any) => Boolean(item.is_paid));
  const isPaid = billingSummary?.is_paid ?? (hasPaidBilling || (totalPaid >= totalTagihan && totalTagihan > 0));
  const isRefunded = sales?.has_refund_transaction;

  const deliveryButtonText = useMemo(() => {
    if (isWarehouseProcessing) return 'Memproses...';
    if (sales?.warehouse_activity?.state === 'done') return 'Selesai Diproses';
    if (sales?.warehouse_activity?.state === 'process') return 'Sedang Diproses';
    if (sales?.warehouse_activity?.state === 'draft') return 'Proses Pengiriman';
    if (sales?.warehouse_activity) return 'Sudah Diproses';
    return 'Proses Barang';
  }, [isWarehouseProcessing, sales?.warehouse_activity]);
  const canDeliver = isPaid
    && sales?.isUnitTypeDetailValid === true
    && deliveryButtonText === 'Proses Barang';

  const resolvedBillingHistories =
    billingHistories.length > 0
      ? billingHistories
      : (sales?.unit_transaction_billing?.unit_transaction_billing_histories ?? []).map((history) => ({
        id: String(history.id ?? ''),
        unit_transaction_billing_id: String(history.unit_transaction_billing_id ?? sales?.unit_transaction_billing?.id ?? ''),
        unit_transaction_id: sales?.id,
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

  const resolvedCompanyId = resolveCompanyId(slug, companyId) || 1;
  const selectedPrintBackground = getLetterheadByCompanyId(resolvedCompanyId);
  const templatePrint = useReportTemplatePrint(selectedPrintBackground);

  const companyName = useMemo(() => {
    const found = companies.find((c) => c.id === resolvedCompanyId || c.slug === slug);
    return found?.name ? found.name.toUpperCase() : getCompanyName(resolvedCompanyId);
  }, [companies, resolvedCompanyId, slug]);

  const detailsQuery = useUnitTransactionTypeDetails(resolveResourceUuid(sales) || (salesId ? String(salesId) : undefined), { page: 1, perPage: 1000 });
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
      price: item.unit_transaction_item?.price ?? item.unit_transaction_item?.unit_type?.sell_price ?? 0,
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
      sales?.documentTemplateId ? String(sales.documentTemplateId) : null
    );
    templatePrint.setIsDialogOpen(true);
  };

  useEffect(() => {
    if (router.query.print === 'true' && !isLoading && (sales?.documentTemplateId || templatePrint.selectedTemplateId)) {
      setTimeout(() => {
        window.print();
      }, 800);
    }
  }, [router.query.print, isLoading, sales, templatePrint.selectedTemplateId]);

  const isUsdTransaction = isUnitUsdTransaction(salesData?.is_usd_transaction !== undefined ? salesData : sales);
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
    return (salesData?.lineItems ?? []).map((item, idx) => ({
      id: item.id || idx,
      unit_type_name: item.tipeUnit ?? '-',
      color: '-',
      chassis_number: '-',
      machine_number: '-',
      price: Number(item.hargaJual || 0),
    }));
  }, [detailsList, salesData?.lineItems]);

  const archiveTotals = useMemo(
    () => [
      {
        key: 'price',
        value: totalTagihan,
        format: (isUsdTransaction ? 'number' : 'currency') as 'currency' | 'number',
        label: 'Total',
      },
    ],
    [totalTagihan, isUsdTransaction]
  );

  const handleArchiveSuccess = async (archive: DocumentArchive) => {
    if (!sales?.id) return;
    try {
      await updateDocArchive.mutateAsync({
        id: String(sales.uuid),
        documentArchiveId: Number(archive.id),
      });
      toast.success(`Arsip dokumen berhasil disimpan dan ditautkan ke transaksi (ID Arsip: ${archive.id})`);
      await refetchSales();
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
      {
        header: 'Bukti Pembayaran',
        alignment: 'left',
        cell: (history) =>
          history.payment_proof ? (
            <a
              href={history.payment_proof}
              target="_blank"
              rel="noreferrer"
              className="text-blue-600 hover:underline text-xs font-medium"
            >
              Lihat Bukti
            </a>
          ) : (
            <span className="text-slate-400">-</span>
          ),
      },
      ...(isUsdTransaction
        ? [
            {
              header: 'Nominal Pembayaran BCA USD',
              alignment: 'right' as const,
              cell: (history: any) => {
                const usdPayment = Number(history.bca_payment_usd_amount ?? 0);
                return usdPayment > 0 ? `$ ${usdPayment.toLocaleString('id-ID')}` : '-';
              },
            },
          ]
        : [
            {
              header: 'Nominal Pembayaran BCA IDR',
              alignment: 'right' as const,
              cell: (history: any) => {
                const bcaPayment = Number(history.bca_payment_amount ?? 0);
                return bcaPayment > 0 ? `Rp ${bcaPayment.toLocaleString('id-ID')}` : '-';
              },
            },
            {
              header: 'Nominal Pembayaran CASH IDR',
              alignment: 'right' as const,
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
                onClick={() => router.push(`/dashboard/${slug}/transaksi/penjualan-unit/${encodeURIComponent(resolveResourceUuid(sales) || String(salesId || ''))}/refund/${encodeURIComponent(resolveResourceUuid(refund))}`)}
                className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer"
              >
                Detail
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [currencyCode, router, sales, salesId, slug]
  );

  const handleCreateUnit = () => {
    router.push(`${basePath}/${id}/create-unit`);
  };

  const handlePayment = () => {
    router.push(`${basePath}/${id}/payment`);
  };

  const handleMarkAsPaid = async () => {
    const targetBillingId = resolveFirstResourceUuid(
      currentBilling,
      sales?.unit_transaction_billing,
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
      toast.error(error?.message || 'Gagal menandai transaksi sebagai Lunas.');
    }
  };

  const handleDelivery = async () => {
    if (!sales?.id) return;
    if (sales.warehouse_activity) {
      setIsDeliveryDialogOpen(false);
      return;
    }

    setIsWarehouseProcessing(true);
    try {
      const warehouseId = String(sales.warehouse?.id ?? '').trim();
      const personId = String(sales.person?.id ?? '').trim();

      if (!warehouseId) {
        toast.error('warehouse_id belum tersedia pada transaksi ini.');
        setIsDeliveryDialogOpen(false);
        return;
      }
      if (!personId) {
        toast.error('person_id belum tersedia pada transaksi ini.');
        setIsDeliveryDialogOpen(false);
        return;
      }

      const items = sales?.unit_transaction_items ?? [];
      if (items.length === 0) {
        toast.error('Item transaksi belum tersedia. Tidak dapat melakukan Proses Barang.');
        setIsDeliveryDialogOpen(false);
        return;
      }

      const incompleteItems: string[] = [];
      items.forEach((item: any) => {
        const qty = Number(item.qty_total ?? 0);
        const assignedCount = (item.unit_type_sold_details ?? []).length;
        if (qty !== assignedCount) {
          const typeName = item.unit_type?.name || `Tipe #${item.unit_type_id}`;
          incompleteItems.push(`${typeName} (Qty: ${qty}, Assigned: ${assignedCount})`);
        }
      });

      if (incompleteItems.length > 0) {
        toast.error(
          `Belum semua unit dialokasikan:\n- ${incompleteItems.join('\n- ')}\n\nSilakan klik tombol Action > Detail pada tabel di bawah untuk memilih stock unit yang ingin dialokasikan.`,
          { duration: 8000 }
        );
        setIsDeliveryDialogOpen(false);
        return;
      }

      const detailIds = items
        .flatMap((item: any) => item.unit_type_sold_details ?? [])
        .map((row: any) => Number(row.id ?? row.unit_transaction_item_detail_id))
        .filter((val: number) => Number.isFinite(val) && val > 0);

      if (detailIds.length === 0) {
        toast.error('Belum ada unit terpilih untuk dikirim.');
        setIsDeliveryDialogOpen(false);
        return;
      }

      const description = String(`Pengiriman Stok Transaksi beli ${sales?.code} Sebanyak ${detailIds?.length} Unit`);

      const activityId = await warehouseActivityService.createIssueActivity({
        unitTransactionId: String(sales.uuid),
        warehouseId,
        personId,
        description,
        unitTransactionItemId: String(items[0]?.id ?? ''),
        type: 'unit-type',
      });

      await warehouseActivityService.dispatchStock(activityId, detailIds);

      await queryClient.invalidateQueries({ queryKey: ['sales-by-id', companyId, sales.uuid] });
      await queryClient.invalidateQueries({ queryKey: ['sales-transactions'] });
      await queryClient.invalidateQueries({ queryKey: ['sales-unit-items', sales.uuid] });
      await queryClient.invalidateQueries({ queryKey: ['stock-units'] });

      await refetchSales();
      toast.success('Stok berhasil dikirim.');
      setIsDeliveryDialogOpen(false);
    } catch (error: any) {
      await refetchSales();
      toast.error(error?.message || 'Gagal mengirim barang.');
      setIsDeliveryDialogOpen(false);
    } finally {
      setIsWarehouseProcessing(false);
    }
  };

  if (isLoading || billingLoading || historyLoading || !salesData) {
    return (
      <DashboardLayout>
        <LoadingState variant="page" />
      </DashboardLayout>
    );
  }

  if (isError || !sales) {
    return (
      <DashboardLayout>
        <div className="flex h-[50vh] flex-col items-center justify-center gap-4">
          <p className="text-muted-foreground">Penjualan tidak ditemukan</p>
          <Button size="sm" onClick={() => router.push(`/dashboard/${slug}/transaksi/penjualan-unit`)}>Kembali ke List</Button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 no-print">
        <PageHeader
          breadcrumbs={[
            { label: 'Penjualan Unit', onClick: () => router.push(`/dashboard/${slug}/transaksi/penjualan-unit`) },
            { label: 'Detail Penjualan' }
          ]}
          title="Data Penjualan"
          onBack={() => router.push(`/dashboard/${slug}/transaksi/penjualan-unit`)}
          subtitle={
            <>
              <span>Kode Jual:</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-orange-600 hover:text-orange-700">{sales.code}</span>
              {isPaid ? (
                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold">
                  Lunas
                </Badge>
              ) : (
                <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700 font-semibold">
                  Belum Lunas
                </Badge>
              )}
              {(sales?.document_archive_id || salesData?.document_archive_id) ? (
                <Badge
                  variant="outline"
                  className="border-blue-200 bg-blue-50 text-blue-700 font-semibold cursor-pointer"
                  onClick={() => router.push(`/dashboard/${slug}/master/document-archive?search=${sales.code}`)}
                  title="Lihat di Arsip Dokumen"
                >
                  Arsip: #{sales?.document_archive_id ?? salesData?.document_archive_id}
                </Badge>
              ) : null}
            </>
          }
          actions={
            <>
              <Button
                size="sm"
                disabled={isPaid ? false : (!canCreate && !canEdit)}
                variant="default"
                onClick={handlePayment}
              >
                <CreditCard className="mr-2 h-4 w-4" />
                {isPaid ? 'Sudah Dibayar' : 'Bayar'}
              </Button>
              <Button
                size="sm"
                type="button"
                variant="success"
                disabled={
                  isPaid
                  || getUnitTransactionRemainingAmount(
                    salesData ?? sales,
                    salesData?.lineItems ?? sales?.unit_transaction_items ?? [],
                    resolvedBillingHistories,
                  ) !== 0
                  || updateBillingIsPaid.isPending
                  || sales?.unit_transaction_billing == null
                  || (!canCreate && !canEdit)
                }
                onClick={() => setIsMarkAsPaidDialogOpen(true)}
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                {isPaid ? 'Sudah Lunas' : 'Tandai Lunas'}
              </Button>
              <Button
                size="sm"
                variant="default"
                disabled={!canDeliver || !canCreate}
                onClick={() => setIsDeliveryDialogOpen(true)}
              >
                {deliveryButtonText}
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
                reportTitle={`Administrasi Penjualan - ${sales.code}`}
                archiveSourceLabel={`Penjualan ${sales.code}`}
                defaultDocumentCode={sales.code}
                defaultArchiveName={`Administrasi Penjualan - ${sales.code}`}
                defaultNotes={`Diarsipkan dari Administrasi Penjualan Unit ${sales.code} (${companyName})`}
                periodLabel={salesData?.tanggal || '-'}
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
                onClick={() => router.push(`/dashboard/${slug}/transaksi/penjualan-unit/edit/${sales?.id}`)}>
                <Edit className="mr-2 h-4 w-4" />
                Edit Data
              </Button>
              {(() => {
                const isTransactionPaid = Boolean(sales?.unit_transaction_billing?.is_paid || isPaid);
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
                    onClick={() => router.push(`/dashboard/${slug}/transaksi/refund-jual?unit_transaction_id=${encodeURIComponent(resolveResourceUuid(sales))}`)}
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
              Status stok saat ini mencakup <span className="font-mono font-medium bg-amber-100 px-1.5 py-0.5 rounded text-amber-900">outbound_return</span>.
            </AlertDescription>
          </Alert>
        ) : null}

        <SalesDetailCards
          data={salesData}
          billingHistories={resolvedBillingHistories}
          billingLock={{
            billingId: resolveFirstResourceUuid(currentBilling, sales?.unit_transaction_billing, billings[0]),
            isTotalLocked: Boolean(
              currentBilling?.is_total_locked ??
              sales?.billing_summary?.is_total_locked ??
              sales?.unit_transaction_billing?.is_total_locked,
            ),
            lockedAt:
              currentBilling?.locked_at ??
              sales?.billing_summary?.locked_at ??
              sales?.unit_transaction_billing?.locked_at,
            lockedByName: currentBilling?.locked_by_user?.name ?? null,
            canEdit,
            onSuccess: async () => {
              await refetchSales();
            },
          }}
        />

        <SalesUnitTable
          lineItems={salesData.lineItems}
          salesId={resolveResourceUuid(sales)}
          onAddUnit={handleCreateUnit}
          canEdit={canEdit}
          canDelete={canDelete}
          canCreate={canCreate}
          isPaid={isPaid}
          isUsdTransaction={isUsdTransaction}
        />

        <UnitTypeDetailTable
          transactionId={resolveResourceUuid(sales)}
          transactionCode={sales.code}
          transactionType="sales"
        />

        <div className="space-y-3">
          <CollapsibleBox title="History Pembayaran" description="Rincian lengkap unit yang terjual">
            <BaseTable
              tableId="sales-payment-history-table"
              data={resolvedBillingHistories}
              columns={historyColumns}
              loading={historyLoading}
            />
          </CollapsibleBox>
        </div>

        <div className="space-y-3">
          <CollapsibleBox title="Riwayat Refund" description="Rincian riwayat refund penjualan">
            <BaseTable
              tableId="sales-refund-history-table"
              data={refundList}
              columns={refundColumns}
              loading={isLoading || (!sales?.unit_transaction_refunds && refundLoading)}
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
            <div className="border border-slate-200 bg-slate-50 text-slate-700 text-sm rounded-md p-2 text-justify">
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
              disabled={updateBillingIsPaid.isPending || (!canCreate && !canEdit)}
            >
              {updateBillingIsPaid.isPending ? 'Memproses...' : 'Ya, Tandai Lunas'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CONFIRMATION DIALOG Proses Barang */}
      <Dialog open={isDeliveryDialogOpen} onOpenChange={setIsDeliveryDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Konfirmasi Proses Barang</DialogTitle>
            <DialogDescription className="pt-2">
              Apakah Anda yakin ingin mengirim barang ini?
            </DialogDescription>
            <div className="border border-slate-200 bg-slate-50 text-slate-700 text-sm rounded-md p-2 text-justify">
              <div className="flex gap-2">
                <span>
                  <Info />
                </span>
                <span>
                  Dengan klik Proses Barang maka akan mengurangi stock <b>Warehouse</b> dan barang akan dikirim ke pembeli.
                </span>
              </div>
            </div>
          </DialogHeader>
          <DialogFooter className="mt-4 flex justify-end gap-2">
            <Button
              size="sm"
              type="button"
              variant="outline"
              onClick={() => setIsDeliveryDialogOpen(false)}
              disabled={isWarehouseProcessing}
            >
              Batal
            </Button>
            <Button
              size="sm"
              type="button"
              className="bg-blue-600 hover:bg-blue-700 text-white"
              onClick={handleDelivery}
              disabled={isWarehouseProcessing}
            >
              {isWarehouseProcessing ? 'Memproses...' : 'Ya, Proses Barang'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {activeDocumentTemplate && salesData && (
        <div className="accounting-print-root hidden print:block [&_.print-letter-page]:!relative [&_.print-letter-page]:!top-auto [&_.print-letter-page]:!left-auto [&_.print-letter-page]:!break-after-page [&_.print-letter-page:last-child]:!break-after-avoid" aria-hidden="true">
          <SalesPrintDocument
            sales={salesData}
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
        reportName="administrasi penjualan"
      />
    </DashboardLayout>
  );
}
