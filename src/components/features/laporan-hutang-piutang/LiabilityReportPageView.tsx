import { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { format } from 'date-fns';
import type { DateRange } from 'react-day-picker';
import { AlertTriangle, CheckCircle2, Clock, Download, MoreVertical, Printer, ReceiptText, RotateCcw, Wallet } from 'lucide-react';
import { toast } from 'sonner';

import type {
  CashLiabilityCategory,
  CashLiabilityItem,
  CashLiabilitySourceBy,
  CashLiabilityTransactionType,
  LiabilityReportDateField,
  LiabilityReportStatus,
} from '@/@types/cash-liability.types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CopyBox } from '@/components/ui/copy-box';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { CustomAndArchiveDocument } from '@/components/ui/CustomAndArchiveDocument';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { formatDate } from '@/components/ui/format-date';
import { Progress } from '@/components/ui/progress';
import { ReportTemplatePrintDialog } from '@/components/ui/report-template-print-dialog';
import { SearchPagination } from '@/components/ui/search-pagination';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TextTruncate } from '@/components/ui/text-truncate';
import BaseTable, { type ColumnDef } from '@/components/ui/base-table';
import { LIABILITY_CATEGORY_OPTIONS, LiabilityCategoryBadge } from '@/components/features/cash-liability/liability-category.utils';
import {
  buildLiabilityArchiveRows,
  buildLiabilityArchiveTotals,
  exportLiabilitiesToCsv,
  getLiabilityArchiveColumns,
  getLiabilityPersonDisplay,
  getLiabilityUserColumnLabel,
} from '@/components/features/cash-liability/liability-report.utils';
import { LaporanHutangPiutangPrintDocument } from '@/components/features/laporan-hutang-piutang/LaporanHutangPiutangPrintDocument';
import { useCompany } from '@/contexts/CompanyContext';
import { useLiabilityReport, useUpdateLiabilityReportPaidStatus } from '@/hooks/report/useLiabilityReport';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import { useReportTemplatePrint } from '@/hooks/useReportTemplatePrint';
import { getCompanyName, getLetterheadByCompanyId, resolveCompanyId } from '@/lib/print-letterhead';
import { getApiErrorMessage } from '@/utils/apiErrorHandler';
import { cn } from '@/lib/utils';

interface LiabilityReportPageViewProps {
  transactionType: CashLiabilityTransactionType;
}

const VIEW_CONFIG: Record<
  CashLiabilityTransactionType,
  {
    headTitle: string;
    title: string;
    subtitle: string;
    reportTitle: string;
    searchAriaLabel: string;
    principalLabel: string;
    remainingLabel: string;
    detailRoutePrefix: string;
  }
> = {
  payable: {
    headTitle: 'Laporan Hutang - Wajira Dashboard',
    title: 'Laporan Hutang',
    subtitle: 'Laporan kewajiban hutang perusahaan berdasarkan kategori, jatuh tempo, dan progres pelunasan.',
    reportTitle: 'Laporan Hutang',
    searchAriaLabel: 'Cari laporan hutang',
    principalLabel: 'Total Pokok Hutang',
    remainingLabel: 'Sisa Hutang',
    detailRoutePrefix: 'data-hutang',
  },
  receivable: {
    headTitle: 'Laporan Piutang - Wajira Dashboard',
    title: 'Laporan Piutang',
    subtitle: 'Laporan tagihan piutang perusahaan berdasarkan kategori, jatuh tempo, dan progres pelunasan.',
    reportTitle: 'Laporan Piutang',
    searchAriaLabel: 'Cari laporan piutang',
    principalLabel: 'Total Pokok Piutang',
    remainingLabel: 'Sisa Piutang',
    detailRoutePrefix: 'data-piutang',
  },
};

export function LiabilityReportPageView({ transactionType }: LiabilityReportPageViewProps) {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';
  const { companyId, isLoading: isCompanyLoading } = useCompany();
  const resolvedCompanyId = resolveCompanyId(router.query.slug, companyId) || Number(companyId || 0);
  const selectedPrintBackground = getLetterheadByCompanyId(resolvedCompanyId);
  const templatePrint = useReportTemplatePrint(selectedPrintBackground);
  const config = VIEW_CONFIG[transactionType];

  const { hasPermission } = usePermissionGuard();
  const canUpdatePaidStatus = hasPermission('report:edit') || hasPermission('finance:edit');

  const [searchInput, setSearchInput] = useState('');
  const [searchValue, setSearchValue] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [statusFilter, setStatusFilter] = useState<'all' | LiabilityReportStatus>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | CashLiabilitySourceBy>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CashLiabilityCategory>('all');
  const [dateField, setDateField] = useState<LiabilityReportDateField>('date');
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const [statusTarget, setStatusTarget] = useState<CashLiabilityItem | null>(null);

  const updatePaidStatusMutation = useUpdateLiabilityReportPaidStatus();

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearchValue(searchInput.trim());
      setPage(1);
    }, 400);

    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const startDate = dateRange?.from ? format(dateRange.from, 'yyyy-MM-dd') : undefined;
  const endDate = dateRange?.to ? format(dateRange.to, 'yyyy-MM-dd') : startDate;

  const query = useLiabilityReport(
    {
      page,
      per_page: perPage,
      company_id: resolvedCompanyId || undefined,
      liability_type: transactionType,
      transaction_type: transactionType,
      liability_category: categoryFilter === 'all' ? undefined : categoryFilter,
      source_by: sourceFilter === 'all' ? undefined : sourceFilter,
      liability_status: statusFilter === 'all' ? undefined : statusFilter,
      date_field: dateField,
      start_date: startDate,
      end_date: endDate,
      search: searchValue || undefined,
    },
    {
      enabled: !isCompanyLoading && resolvedCompanyId > 0,
    },
  );

  const items = useMemo(() => query.data?.data ?? [], [query.data?.data]);
  const meta = query.data?.meta ?? {
    currentPage: page,
    perPage,
    total: items.length,
    lastPage: 1,
  };

  const summary = useMemo(() => {
    return items.reduce(
      (acc, item) => {
        const isUsd = Boolean(item.cash_flow?.is_usd_transaction);
        if (isUsd) {
          acc.principalUsd += item.principal_amount;
          acc.paidUsd += item.total_paid;
          acc.remainingUsd += item.remaining_amount;
        } else {
          acc.principalIdr += item.principal_amount;
          acc.paidIdr += item.total_paid;
          acc.remainingIdr += item.remaining_amount;
        }
        if (item.is_paid) {
          acc.paidCount += 1;
        } else {
          acc.unpaidCount += 1;
          if (item.is_overdue) acc.overdueCount += 1;
        }
        return acc;
      },
      {
        principalIdr: 0,
        paidIdr: 0,
        remainingIdr: 0,
        principalUsd: 0,
        paidUsd: 0,
        remainingUsd: 0,
        paidCount: 0,
        unpaidCount: 0,
        overdueCount: 0,
      },
    );
  }, [items]);

  const summaryCards = [
    {
      label: config.principalLabel,
      value: currenciesFormat('idr', summary.principalIdr),
      subValue: summary.principalUsd > 0 ? currenciesFormat('usd', summary.principalUsd) : undefined,
      icon: <Wallet className="h-4 w-4 text-slate-600" />,
      tone: 'border-slate-200 bg-white',
      valueClass: 'text-slate-950',
    },
    {
      label: 'Total Terbayar',
      value: currenciesFormat('idr', summary.paidIdr),
      subValue: summary.paidUsd > 0 ? currenciesFormat('usd', summary.paidUsd) : undefined,
      icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" />,
      tone: 'border-emerald-200 bg-emerald-50/40',
      valueClass: 'text-emerald-700',
    },
    {
      label: config.remainingLabel,
      value: currenciesFormat('idr', summary.remainingIdr),
      subValue: summary.remainingUsd > 0 ? currenciesFormat('usd', summary.remainingUsd) : undefined,
      icon: <Clock className="h-4 w-4 text-amber-600" />,
      tone: 'border-amber-200 bg-amber-50/40',
      valueClass: 'text-amber-700',
    },
    {
      label: 'Ringkasan Status',
      value: `${summary.unpaidCount} Belum Lunas`,
      subValue: `${summary.paidCount} Lunas • ${summary.overdueCount} Terlambat`,
      icon: <ReceiptText className="h-4 w-4 text-blue-600" />,
      tone: 'border-blue-200 bg-blue-50/40',
      valueClass: 'text-blue-700',
    },
  ];

  const handleResetFilters = () => {
    setSearchInput('');
    setSearchValue('');
    setStatusFilter('all');
    setSourceFilter('all');
    setCategoryFilter('all');
    setDateField('date');
    setDateRange(undefined);
    setPage(1);
  };

  const handleConfirmTogglePaidStatus = async () => {
    if (!statusTarget) return;
    const nextIsPaid = !statusTarget.is_paid;
    try {
      await updatePaidStatusMutation.mutateAsync({
        id: statusTarget.id,
        payload: { is_paid: nextIsPaid },
      });
      toast.success(
        nextIsPaid
          ? `Status ${statusTarget.code} berhasil ditandai Lunas`
          : `Status ${statusTarget.code} dikembalikan ke Belum Lunas`,
      );
      setStatusTarget(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error) || 'Gagal memperbarui status pembayaran');
    }
  };

  const columns = useMemo<ColumnDef<CashLiabilityItem>[]>(
    () => [
      {
        header: 'KODE TRANSAKSI',
        accessorKey: 'code',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <CopyBox
            text={item.code}
            href={`/dashboard/${slug}/finance/${config.detailRoutePrefix}/${item.id}`}
          />
        ),
      },
      {
        header: 'KODE KAS HARIAN',
        accessorKey: 'cash_flow.code',
        sortable: true,
        alignment: 'left',
        cell: (item) =>
          item.cash_flow?.code ? (
            <CopyBox
              text={item.cash_flow.code}
              href={item.cash_flow_id ? `/dashboard/${slug}/finance/transaksi-kas-harian/${item.cash_flow_id}` : undefined}
            />
          ) : (
            <span className="text-slate-400">-</span>
          ),
      },
      {
        header: getLiabilityUserColumnLabel(transactionType).toUpperCase(),
        accessorKey: 'person_name',
        sortable: true,
        alignment: 'left',
        cell: (item) => {
          const { name, subtitle } = getLiabilityPersonDisplay(item);
          return (
            <div className="min-w-[140px]">
              <div className="font-medium text-slate-800">{name}</div>
              {subtitle ? (
                <div className="text-xs text-slate-500">{subtitle}</div>
              ) : null}
            </div>
          );
        },
      },
      {
        header: 'SUMBER',
        accessorKey: 'source_by',
        sortable: true,
        alignment: 'left',
        cell: (item) => {
          const isSystem = item.source_by === 'system';
          return (
            <Badge
              variant="outline"
              className={
                isSystem
                  ? 'border-blue-200 bg-blue-50 text-blue-700 font-semibold'
                  : 'border-amber-200 bg-amber-50 text-amber-700 font-semibold'
              }
            >
              {isSystem ? 'Sistem' : 'Manual'}
            </Badge>
          );
        },
      },
      {
        header: 'KATEGORI',
        accessorKey: 'liability_category',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <LiabilityCategoryBadge
            category={item.liability_category}
            label={item.liability_category_label}
          />
        ),
      },
      {
        header: 'TANGGAL',
        accessorKey: 'date',
        sortable: true,
        alignment: 'left',
        cell: (item) => {
          const displayDate = item.date || item.cash_flow?.date;
          return <span className="whitespace-nowrap text-slate-700">{displayDate ? formatDate(displayDate) : '-'}</span>;
        },
      },
      {
        header: 'JATUH TEMPO',
        accessorKey: 'due_date',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-medium text-slate-800">
              {item.due_date ? formatDate(item.due_date) : '-'}
            </span>
            {item.is_overdue && !item.is_paid ? (
              <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700 text-[10px] px-1.5 py-0">
                <AlertTriangle className="h-3 w-3 mr-0.5" />
                Terlambat
              </Badge>
            ) : null}
          </div>
        ),
      },
      {
        header: 'CATATAN',
        accessorKey: 'description',
        sortable: false,
        alignment: 'left',
        cell: (item) => (
          <TextTruncate
            text={item.description || item.cash_flow?.note || '-'}
            maxLength={45}
            className="max-w-[240px] text-slate-700"
          />
        ),
      },
      {
        header: 'POKOK',
        accessorKey: 'principal_amount',
        sortable: true,
        alignment: 'right',
        cell: (item) => {
          const currency = item.cash_flow?.is_usd_transaction ? 'usd' : 'idr';
          return <span className="font-semibold text-slate-900">{currenciesFormat(currency, item.principal_amount)}</span>;
        },
      },
      {
        header: 'TERBAYAR',
        accessorKey: 'total_paid',
        sortable: true,
        alignment: 'right',
        cell: (item) => {
          const currency = item.cash_flow?.is_usd_transaction ? 'usd' : 'idr';
          return <span className="font-medium text-emerald-700">{currenciesFormat(currency, item.total_paid)}</span>;
        },
      },
      ...(transactionType === 'payable'
        ? [
            {
              header: 'SISA',
              accessorKey: 'remaining_amount',
              sortable: true,
              alignment: 'right',
              cell: (item: CashLiabilityItem) => {
                const currency = item.cash_flow?.is_usd_transaction ? 'usd' : 'idr';
                return <span className="font-semibold text-amber-700">{currenciesFormat(currency, item.remaining_amount)}</span>;
              },
            } satisfies ColumnDef<CashLiabilityItem>,
          ]
        : []),
      {
        header: 'PROGRES',
        accessorKey: 'paid_percentage',
        sortable: true,
        alignment: 'center',
        cell: (item) => {
          const pct = Math.min(100, Math.max(0, Number(item.paid_percentage || 0)));
          return (
            <div className="min-w-[100px] space-y-1">
              <Progress value={pct} className="h-2" />
              <div className="text-[11px] font-medium text-slate-600">{pct.toFixed(1)}%</div>
            </div>
          );
        },
      },
      {
        header: 'STATUS',
        accessorKey: 'is_paid',
        sortable: true,
        alignment: 'center',
        cell: (item) => (
          <Badge
            variant="outline"
            className={
              item.is_paid
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold'
                : item.is_overdue
                  ? 'border-rose-200 bg-rose-50 text-rose-700 font-semibold'
                  : 'border-amber-200 bg-amber-50 text-amber-700 font-semibold'
            }
          >
            {item.is_paid ? 'Lunas' : item.is_overdue ? 'Jatuh Tempo' : 'Belum Lunas'}
          </Badge>
        ),
      },
      {
        header: 'AKSI',
        accessorKey: 'id',
        alignment: 'center',
        cell: (item) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => void router.push(`/dashboard/${slug}/finance/${config.detailRoutePrefix}/${item.id}`)}
              >
                Lihat Detail
              </DropdownMenuItem>
              {canUpdatePaidStatus ? (
                <DropdownMenuItem onClick={() => setStatusTarget(item)}>
                  {item.is_paid ? 'Tandai Belum Lunas' : 'Tandai Lunas'}
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [canUpdatePaidStatus, config.detailRoutePrefix, router, slug, transactionType],
  );

  const archiveRows = useMemo(() => buildLiabilityArchiveRows(items), [items]);
  const archiveColumns = useMemo(() => getLiabilityArchiveColumns(transactionType), [transactionType]);

  const archiveTotals = useMemo(
    () =>
      buildLiabilityArchiveTotals({
        transactionType,
        principalLabel: config.principalLabel,
        remainingLabel: config.remainingLabel,
        principalIdr: summary.principalIdr,
        paidIdr: summary.paidIdr,
        remainingIdr: summary.remainingIdr,
      }),
    [config.principalLabel, config.remainingLabel, summary.paidIdr, summary.principalIdr, summary.remainingIdr, transactionType],
  );

  const periodLabel = useMemo(() => {
    if (startDate && endDate) {
      return `${formatDate(startDate)} - ${formatDate(endDate)}`;
    }
    if (startDate) {
      return formatDate(startDate);
    }
    return 'Semua Periode';
  }, [endDate, startDate]);

  const handleExportCsv = () =>
    exportLiabilitiesToCsv({
      items,
      transactionType,
      reportTitle: config.reportTitle,
      companyName: getCompanyName(resolvedCompanyId),
      periodLabel,
    });

  return (
    <DashboardLayout>
      <Head>
        <title>{config.headTitle}</title>
      </Head>

      <div className="no-print space-y-6 p-4 md:p-6">
        <PageHeader
          title={config.title}
          subtitle={config.subtitle}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleResetFilters}>
                <RotateCcw className="mr-2 h-4 w-4" />
                Reset Filter
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportCsv}
                disabled={items.length === 0 || query.isFetching}
              >
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={templatePrint.openPrintDialog}
                disabled={items.length === 0}
              >
                <Printer className="mr-2 h-4 w-4" />
                Print
              </Button>
              <CustomAndArchiveDocument
                reportTitle={config.reportTitle}
                companyName={getCompanyName(resolvedCompanyId)}
                periodLabel={periodLabel}
                data={archiveRows}
                columns={archiveColumns}
                totals={archiveTotals}
                archiveSourceLabel={config.reportTitle}
                defaultArchiveName={`${config.reportTitle} - ${periodLabel}`}
                size="sm"
                disabled={items.length === 0}
              />
            </div>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => (
            <Card key={card.label} className={cn('border shadow-none', card.tone)}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                  <span>{card.label}</span>
                  {card.icon}
                </div>
                <div className={cn('mt-2 text-lg font-bold tracking-tight', card.valueClass)}>{card.value}</div>
                {card.subValue ? <div className="mt-1 text-xs text-slate-500">{card.subValue}</div> : null}
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="border-slate-200 shadow-none">
          <CardContent className="space-y-4 p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
              <Select
                value={statusFilter}
                onValueChange={(value) => {
                  setStatusFilter(value as 'all' | LiabilityReportStatus);
                  setPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Filter Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Status</SelectItem>
                  <SelectItem value="unpaid">Belum Lunas</SelectItem>
                  <SelectItem value="paid">Lunas</SelectItem>
                  <SelectItem value="overdue">Jatuh Tempo</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={categoryFilter}
                onValueChange={(value) => {
                  setCategoryFilter(value as 'all' | CashLiabilityCategory);
                  setPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Filter Kategori" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Kategori</SelectItem>
                  {LIABILITY_CATEGORY_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={sourceFilter}
                onValueChange={(value) => {
                  setSourceFilter(value as 'all' | CashLiabilitySourceBy);
                  setPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Filter Sumber" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Sumber</SelectItem>
                  <SelectItem value="system">Sistem (Kas Harian)</SelectItem>
                  <SelectItem value="manual">Manual</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={dateField}
                onValueChange={(value) => {
                  setDateField(value as LiabilityReportDateField);
                  setPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Berdasarkan Tanggal" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="date">Tanggal Transaksi</SelectItem>
                  <SelectItem value="due_date">Tanggal Jatuh Tempo</SelectItem>
                  <SelectItem value="last_payment_at">Pembayaran Terakhir</SelectItem>
                </SelectContent>
              </Select>

              <DatePickerWithRange
                date={dateRange}
                onChange={(nextDate) => {
                  setDateRange(nextDate);
                  setPage(1);
                }}
                placeholder="Pilih rentang tanggal"
              />
            </div>

            <SearchPagination
              searchValue={searchInput}
              onSearchChange={setSearchInput}
              searchPlaceholder="Cari kode atau catatan..."
              searchAriaLabel={config.searchAriaLabel}
              page={page}
              perPage={perPage}
              total={meta.total}
              lastPage={meta.lastPage}
              onPageChange={setPage}
              onPerPageChange={(nextPerPage) => {
                setPerPage(nextPerPage);
                setPage(1);
              }}
            >
              <BaseTable
                columns={columns}
                data={items}
                loading={query.isLoading || query.isFetching || isCompanyLoading}
                onRefresh={() => void query.refetch()}
                emptyMessage="Tidak ada data laporan yang sesuai filter."
              />
            </SearchPagination>
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={Boolean(statusTarget)} onOpenChange={(open) => !open && setStatusTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {statusTarget?.is_paid ? 'Tandai Belum Lunas?' : 'Tandai Lunas?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {statusTarget?.is_paid
                ? `Anda akan mengubah status ${statusTarget?.code} menjadi Belum Lunas.`
                : `Anda akan menandai ${statusTarget?.code} sebagai Lunas.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updatePaidStatusMutation.isPending}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmTogglePaidStatus}
              disabled={updatePaidStatusMutation.isPending}
            >
              {updatePaidStatusMutation.isPending ? 'Menyimpan...' : 'Ya, Lanjutkan'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <LaporanHutangPiutangPrintDocument
        reportTitle={config.reportTitle}
        transactionType={transactionType}
        data={items}
        template={templatePrint.selectedTemplate}
        fallbackBackground={selectedPrintBackground}
        companyName={getCompanyName(resolvedCompanyId)}
        periodLabel={periodLabel}
        reportPage={page}
        reportTotal={meta.total}
        printedAt={templatePrint.printedAt}
      />

      <ReportTemplatePrintDialog
        open={templatePrint.isDialogOpen}
        onOpenChange={templatePrint.setIsDialogOpen}
        selectedTemplateId={templatePrint.selectedTemplateId}
        onTemplateChange={templatePrint.setSelectedTemplateId}
        onPrint={templatePrint.printWithSelectedTemplate}
        isPreparingPrint={templatePrint.isPreparingPrint}
        reportName={config.reportTitle.toLowerCase()}
      />
    </DashboardLayout>
  );
}
