'use client';

import { useState, type CSSProperties } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { format } from 'date-fns';
import { DocumentTemplatePrintFooter } from '@/components/common/DocumentTemplatePrintFooter';
import { PrintLetterPage } from '@/components/common/PrintLetterPage';
import { ReportArchiveAction } from '@/components/features/report-archive/ReportArchiveAction';
import TransactionReportFilter from '@/components/features/transaction-report/TransactionReportFilter';
import TransactionReportTable from '@/components/features/transaction-report/TransactionReportTable';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import { ReportTemplatePrintDialog } from '@/components/ui/report-template-print-dialog';
import { getObjectStorageUrl } from '@/components/ui/storage-image';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCompany } from '@/contexts/CompanyContext';
import { useReportTemplatePrint } from '@/hooks/useReportTemplatePrint';
import { useTransactionReport } from '@/hooks/useTransactionReport';
import { getCompanyName, getLetterheadByCompanyId, resolveCompanyId } from '@/lib/print-letterhead';
import type {
  SparepartTransactionReportRow,
  TransactionReportRow,
  TransactionReportType,
} from '@/services/transaction-report.service';

interface TransactionReportPageViewProps {
  type: TransactionReportType;
}

export default function TransactionReportPageView({ type }: TransactionReportPageViewProps) {
  const isPurchase = type === 'purchase';
  const [reportItem, setReportItem] = useState<'unit' | 'sparepart'>('unit');
  const router = useRouter();
  const { companyId } = useCompany();

  const {
    data,
    pagination,
    isLoading,
    filters,
    setPage,
    setPerPage,
    applyFilters,
    resetFilters,
    handleSortChange,
  } = useTransactionReport(type, reportItem);

  const unitData = data as TransactionReportRow[];
  const sparepartData = data as SparepartTransactionReportRow[];

  const resolvedCompanyId = resolveCompanyId(router.query.slug, companyId);
  const companyName = getCompanyName(resolvedCompanyId);
  const selectedPrintBackground = getLetterheadByCompanyId(resolvedCompanyId);
  const templatePrint = useReportTemplatePrint(selectedPrintBackground);
  const templateBackground = templatePrint.selectedTemplate?.documentTemplate
    ? getObjectStorageUrl(templatePrint.selectedTemplate.documentTemplate)
    : selectedPrintBackground;
  const templateColor =
    templatePrint.selectedTemplate && /^#[0-9a-f]{6}$/i.test(templatePrint.selectedTemplate.tableColor)
      ? templatePrint.selectedTemplate.tableColor
      : '#1f4163';

  const reportTitle = isPurchase ? 'Laporan Pembelian' : 'Laporan Penjualan';
  const reportSubtitle = isPurchase
    ? 'Pantau semua transaksi pembelian unit dan sparepart'
    : 'Pantau semua transaksi penjualan unit dan sparepart';

  const periodLabel =
    filters.startDate && filters.endDate
      ? `${format(new Date(filters.startDate), 'dd MMM yyyy')} - ${format(new Date(filters.endDate), 'dd MMM yyyy')}`
      : 'Semua Periode';

  const handleReportItemChange = (value: string) => {
    setReportItem(value as 'unit' | 'sparepart');
    setPage(1);
  };

  const exportToCSV = () => {
    const personHeader = isPurchase ? 'SUPPLIER' : 'CUSTOMER';
    const docHeader = isPurchase ? 'NO PEMBELIAN,TGL BELI' : 'NO PENJUALAN,TGL JUAL';
    const priceHeader = isPurchase ? 'HARGA BELI' : 'HARGA JUAL';
    const periodText =
      filters.startDate && filters.endDate
        ? `Periode: ${format(new Date(filters.startDate), 'dd/MM/yyyy')} s.d. ${format(new Date(filters.endDate), 'dd/MM/yyyy')}`
        : 'Semua Periode';

    let csvContent = `"REKAP ${isPurchase ? 'PEMBELIAN' : 'PENJUALAN'} ${reportItem.toUpperCase()}"\n`;
    csvContent += `"${companyName}"\n`;
    csvContent += `"${periodText}"\n\n`;

    if (reportItem === 'sparepart') {
      csvContent += `NO,${docHeader},${personHeader},SPAREPART,KODE SPAREPART,QTY,${priceHeader},DISKON,TOTAL,STATUS\n`;
      sparepartData.forEach((item, idx) => {
        csvContent += [
          idx + 1,
          `"${item.transaction_code}"`,
          `"${new Date(item.transaction_date).toLocaleDateString('id-ID')}"`,
          `"${item.person_name || '-'}"`,
          `"${item.sparepart_name || '-'}"`,
          `"${item.sparepart_code || '-'}"`,
          item.qty || 0,
          item.price || 0,
          item.discount || 0,
          item.total || 0,
          `"${item.payment_status || (item.is_paid ? 'Lunas' : 'Belum Lunas')}"`,
        ].join(',') + '\n';
      });
    } else {
      csvContent += `NO,${docHeader},${personHeader},TIPE UNIT,NO MESIN,NO RANGKA,QTY,${priceHeader},BIAYA BBN,BIAYA EKSPEDISI,BIAYA LAINNYA,HPP,DPP,PPN,TOTAL,STATUS\n`;
      unitData.forEach((item, idx) => {
        csvContent += [
          idx + 1,
          `"${item.transaction_code}"`,
          `"${new Date(item.transaction_date).toLocaleDateString('id-ID')}"`,
          `"${item.person_name || '-'}"`,
          `"${item.unit_name || '-'}"`,
          `"${item.machine_number || '-'}"`,
          `"${item.chassis_number || '-'}"`,
          item.qty || 1,
          item.price || 0,
          item.bbn || 0,
          item.expedition_fee || 0,
          item.other_fee || 0,
          item.hpp_fee || 0,
          item.dpp || 0,
          item.ppn || 0,
          item.total || 0,
          `"${item.payment_status || (item.is_paid ? 'Lunas' : 'Belum Lunas')}"`,
        ].join(',') + '\n';
      });
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${reportTitle.replace(/\s+/g, '_')}_${reportItem}_${Date.now()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout>
      <Head>
        <title>{reportTitle} - Wajira Dashboard</title>
      </Head>

      <div className="space-y-6">
        <div className="no-print">
          <PageHeader
            title={reportTitle}
            subtitle={reportSubtitle}
            actions={
              <ReportArchiveAction
                reportTitle={`${reportTitle} ${reportItem.toUpperCase()}`}
                periodLabel={periodLabel}
                data={data}
                disabled={isLoading}
              />
            }
          />
        </div>

        <div className="space-y-4">
          {/* Tab Jenis Item: Unit Tipe / Sparepart */}
          <Tabs value={reportItem} onValueChange={handleReportItemChange} className="no-print">
            <TabsList className="h-auto bg-slate-100 p-1">
              <TabsTrigger value="unit" className="px-5 py-2">
                Unit Tipe
              </TabsTrigger>
              <TabsTrigger value="sparepart" className="px-5 py-2">
                Sparepart
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Seluruh Filter dalam 1 Halaman */}
          <TransactionReportFilter
            type={type}
            reportItem={reportItem}
            filters={filters}
            onApplyFilters={applyFilters}
            onResetFilters={resetFilters}
            onPrint={() => templatePrint.openPrintDialog()}
            onDownload={exportToCSV}
          />

          <PrintLetterPage
            id={`laporan-${type}-print`}
            className="laporan-transaksi-print-area"
            letterheadSrc={templateBackground}
          >
            <div
              className="laporan-transaksi-print-content templated-report-print-content"
              style={{ '--report-template-color': templateColor } as CSSProperties}
            >
              <div className="mb-8 flex flex-col items-center justify-center space-y-1 text-center">
                <h2 className="text-[13px] font-bold uppercase tracking-wide text-gray-900">
                  REKAP {isPurchase ? 'PEMBELIAN' : 'PENJUALAN'} {reportItem.toUpperCase()}
                </h2>
                <p className="text-[13px] font-bold tracking-wide text-gray-900">
                  {companyName}
                </p>
                <p className="text-[13px] font-semibold text-gray-800 opacity-90">
                  {filters.startDate && filters.endDate
                    ? `Periode: ${format(new Date(filters.startDate), 'dd/MM/yyyy')} s.d. ${format(new Date(filters.endDate), 'dd/MM/yyyy')}`
                    : 'Semua Periode'}
                </p>
              </div>

              <TransactionReportTable
                type={type}
                reportItem={reportItem}
                data={data}
                pagination={pagination}
                isLoading={isLoading}
                onPageChange={setPage}
                onPerPageChange={setPerPage}
                onSortChange={handleSortChange}
              />

              <DocumentTemplatePrintFooter template={templatePrint.selectedTemplate} />
            </div>
          </PrintLetterPage>
        </div>

        <ReportTemplatePrintDialog
          open={templatePrint.isDialogOpen}
          onOpenChange={templatePrint.setIsDialogOpen}
          selectedTemplateId={templatePrint.selectedTemplateId}
          onTemplateChange={templatePrint.setSelectedTemplateId}
          onPrint={templatePrint.printWithSelectedTemplate}
          isPreparingPrint={templatePrint.isPreparingPrint}
          reportName={reportTitle.toLowerCase()}
        />
      </div>
    </DashboardLayout>
  );
}
