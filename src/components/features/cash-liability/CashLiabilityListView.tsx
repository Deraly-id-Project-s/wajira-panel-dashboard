import { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { format } from 'date-fns';
import type { DateRange } from 'react-day-picker';
import { CheckCircle2, Clock, Download, MoreVertical, Plus, Printer, ReceiptText, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import type {
  CashLiabilityCategory,
  CashLiabilityItem,
  CashLiabilitySourceBy,
  CashLiabilityTransactionType,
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
import { useCompany } from '@/contexts/CompanyContext';
import { useCashLiabilities, useDeleteCashLiability } from '@/hooks/useCashLiability';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import { useReportTemplatePrint } from '@/hooks/useReportTemplatePrint';
import { getCompanyName, getLetterheadByCompanyId, resolveCompanyId } from '@/lib/print-letterhead';
import { getApiErrorMessage } from '@/utils/apiErrorHandler';
import { cn } from '@/lib/utils';
import { CashLiabilityFormDialog } from './CashLiabilityFormDialog';
import { LIABILITY_CATEGORY_OPTIONS, LiabilityCategoryBadge } from './liability-category.utils';
import {
  buildLiabilityArchiveRows,
  buildLiabilityArchiveTotals,
  exportLiabilitiesToCsv,
  getLiabilityArchiveColumns,
  getLiabilityPersonDisplay,
  getLiabilityUserColumnLabel,
} from './liability-report.utils';
import { LaporanHutangPiutangPrintDocument } from '@/components/features/laporan-hutang-piutang/LaporanHutangPiutangPrintDocument';

interface CashLiabilityListViewProps {
  transactionType: CashLiabilityTransactionType;
}

const VIEW_CONFIG: Record<
  CashLiabilityTransactionType,
  {
    headTitle: string;
    title: string;
    subtitle: string;
    searchAriaLabel: string;
    principalLabel: string;
    remainingLabel: string;
  }
> = {
  payable: {
    headTitle: 'Data Hutang - Wajira Dashboard',
    title: 'Data Hutang',
    subtitle: 'Pantau kewajiban hutang perusahaan, progres pembayaran, dan jatuh tempo.',
    searchAriaLabel: 'Cari data hutang',
    principalLabel: 'Total Pokok Hutang',
    remainingLabel: 'Sisa Hutang',
  },
  receivable: {
    headTitle: 'Data Piutang - Wajira Dashboard',
    title: 'Data Piutang',
    subtitle: 'Pantau tagihan piutang perusahaan, progres pelunasan, dan jatuh tempo.',
    searchAriaLabel: 'Cari data piutang',
    principalLabel: 'Total Pokok Piutang',
    remainingLabel: 'Sisa Piutang',
  },
};

export function CashLiabilityListView({ transactionType }: CashLiabilityListViewProps) {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';
  const { companyId, isLoading: isCompanyLoading } = useCompany();
  const companyNumber = Number(companyId || 0);
  const resolvedCompanyId = resolveCompanyId(router.query.slug, companyId) || companyNumber;
  const selectedPrintBackground = getLetterheadByCompanyId(resolvedCompanyId);
  const templatePrint = useReportTemplatePrint(selectedPrintBackground);
  const config = VIEW_CONFIG[transactionType];

  const { hasPermission } = usePermissionGuard();
  const canCreate = hasPermission('finance:create');
  const canEdit = hasPermission('finance:edit');
  const canDelete = hasPermission('finance:delete');

  const [searchInput, setSearchInput] = useState('');
  const [searchValue, setSearchValue] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [paidFilter, setPaidFilter] = useState<'all' | 'unpaid' | 'paid'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | CashLiabilitySourceBy>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CashLiabilityCategory>('all');
  const [date, setDate] = useState<DateRange | undefined>();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CashLiabilityItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CashLiabilityItem | null>(null);

  const deleteMutation = useDeleteCashLiability();

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearchValue(searchInput.trim());
      setPage(1);
    }, 400);

    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const startDate = date?.from ? format(date.from, 'yyyy-MM-dd') : undefined;
  const endDate = date?.to ? format(date.to, 'yyyy-MM-dd') : undefined;

  const query = useCashLiabilities(
    {
      page,
      per_page: perPage,
      company_id: companyNumber || undefined,
      liability_type: transactionType,
      transaction_type: transactionType,
      liability_category: categoryFilter === 'all' ? undefined : categoryFilter,
      source_by: sourceFilter === 'all' ? undefined : sourceFilter,
      search: searchValue || undefined,
      is_paid: paidFilter === 'all' ? undefined : paidFilter === 'paid',
      start_date: startDate,
      end_date: endDate,
    },
    {
      enabled: !isCompanyLoading && companyNumber > 0,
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
      subValue: `${summary.paidCount} Lunas (halaman ini)`,
      icon: <ReceiptText className="h-4 w-4 text-blue-600" />,
      tone: 'border-blue-200 bg-blue-50/40',
      valueClass: 'text-blue-700',
    },
  ];

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      toast.success('Data berhasil dihapus');
      setDeleteTarget(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error) || 'Gagal menghapus data');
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
            href={`/dashboard/${slug}/finance/${transactionType === 'payable' ? 'data-hutang' : 'data-piutang'}/${item.id}`}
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
          <span className="whitespace-nowrap font-medium text-slate-800">
            {item.due_date ? formatDate(item.due_date) : '-'}
          </span>
        ),
      },
      {
        header: 'CATATAN',
        accessorKey: 'description',
        sortable: true,
        alignment: 'left',
        cell: (item) => <TextTruncate text={item.description || item.cash_flow?.note || '-'} maxLength={32} />,
      },
      {
        header: 'POKOK',
        accessorKey: 'principal_amount',
        sortable: true,
        alignment: 'left',
        cell: (item) => {
          const currency = item.cash_flow?.is_usd_transaction ? 'usd' : 'idr';
          return (
            <span className="font-semibold text-slate-900 whitespace-nowrap">
              {currenciesFormat(currency, item.principal_amount)}
            </span>
          );
        },
      },
      {
        header: 'TERBAYAR',
        accessorKey: 'total_paid',
        sortable: true,
        alignment: 'left',
        cell: (item) => {
          const currency = item.cash_flow?.is_usd_transaction ? 'usd' : 'idr';
          const pct = Math.min(100, Math.max(0, Number(item.paid_percentage || 0)));
          return (
            <div className="min-w-[130px] space-y-1 text-right">
              <div className="flex items-center justify-end gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                <span>{currenciesFormat(currency, item.total_paid)}</span>
                <span className="text-[11px] text-slate-500">({pct.toFixed(0)}%)</span>
              </div>
              <Progress value={pct} className="h-1.5" />
            </div>
          );
        },
      },
      ...(transactionType === 'payable'
        ? [
            {
              header: 'SISA',
              accessorKey: 'remaining_amount',
              sortable: true,
              alignment: 'left',
              cell: (item: CashLiabilityItem) => {
                const currency = item.cash_flow?.is_usd_transaction ? 'usd' : 'idr';
                return (
                  <span className={cn('font-semibold whitespace-nowrap', item.remaining_amount > 0 ? 'text-rose-700' : 'text-slate-500')}>
                    {currenciesFormat(currency, item.remaining_amount)}
                  </span>
                );
              },
            } satisfies ColumnDef<CashLiabilityItem>,
          ]
        : []),
      {
        header: 'STATUS',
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
            {item.is_paid ? 'Lunas' : 'Belum Lunas'}
          </Badge>
        ),
      },
      {
        header: 'AKSI',
        alignment: 'left',
        sticky: 'right',
        cell: (item) => {
          const isSystem = item.source_by === 'system';
          const detailUrl = `/dashboard/${slug}/finance/${transactionType === 'payable' ? 'data-hutang' : 'data-piutang'}/${item.id}`;

          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0 cursor-pointer">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => void router.push(detailUrl)}
                  className="cursor-pointer"
                >
                  Detail
                </DropdownMenuItem>
                {item.cash_flow_id ? (
                  <DropdownMenuItem
                    onClick={() => void router.push(`/dashboard/${slug}/finance/transaksi-kas-harian/${item.cash_flow_id}`)}
                    className="cursor-pointer"
                  >
                    Detail Kas Harian
                  </DropdownMenuItem>
                ) : null}
                {canEdit ? (
                  <DropdownMenuItem
                    disabled={isSystem}
                    onClick={() => {
                      if (isSystem) return;
                      setEditingItem(item);
                      setIsFormOpen(true);
                    }}
                    className="cursor-pointer disabled:cursor-not-allowed"
                  >
                    Edit
                  </DropdownMenuItem>
                ) : null}
                {canDelete ? (
                  <DropdownMenuItem
                    disabled={isSystem}
                    onClick={() => {
                      if (isSystem) return;
                      setDeleteTarget(item);
                    }}
                    className="text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer disabled:cursor-not-allowed"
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
    [canDelete, canEdit, router, slug, transactionType],
  );

  return (
    <DashboardLayout>
      <Head>
        <title>{config.headTitle}</title>
      </Head>

      <div className="no-print space-y-6">
        <PageHeader
          title={config.title}
          subtitle={config.subtitle}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  exportLiabilitiesToCsv({
                    items,
                    transactionType,
                    reportTitle: config.title,
                    companyName: getCompanyName(resolvedCompanyId),
                    periodLabel:
                      startDate && endDate
                        ? `${formatDate(startDate)} - ${formatDate(endDate)}`
                        : startDate
                          ? formatDate(startDate)
                          : 'Semua Periode',
                  })
                }
                disabled={items.length === 0 || query.isFetching}
              >
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={templatePrint.openPrintDialog}
                disabled={items.length === 0}
              >
                <Printer className="mr-2 h-4 w-4" />
                Print
              </Button>
              <CustomAndArchiveDocument
                reportTitle={config.title}
                companyName={getCompanyName(resolvedCompanyId)}
                periodLabel={
                  startDate && endDate
                    ? `${formatDate(startDate)} - ${formatDate(endDate)}`
                    : startDate
                      ? formatDate(startDate)
                      : 'Semua Periode'
                }
                data={buildLiabilityArchiveRows(items)}
                columns={getLiabilityArchiveColumns(transactionType)}
                totals={buildLiabilityArchiveTotals({
                  transactionType,
                  principalLabel: config.principalLabel,
                  remainingLabel: config.remainingLabel,
                  principalIdr: summary.principalIdr,
                  paidIdr: summary.paidIdr,
                  remainingIdr: summary.remainingIdr,
                })}
                archiveSourceLabel={config.title}
                defaultArchiveName={`${config.title} - ${
                  startDate && endDate
                    ? `${formatDate(startDate)} - ${formatDate(endDate)}`
                    : startDate
                      ? formatDate(startDate)
                      : 'Semua Periode'
                }`}
                size="sm"
                disabled={items.length === 0}
              />
            </div>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {summaryCards.map((card) => (
            <Card key={card.label} className={cn('rounded-md shadow-xs', card.tone)}>
              <CardContent className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{card.label}</p>
                  <p className={cn('mt-1.5 text-lg font-bold break-words', card.valueClass)}>{card.value}</p>
                  {card.subValue ? <p className="mt-0.5 text-xs text-slate-500">{card.subValue}</p> : null}
                </div>
                <div className="rounded-md border border-slate-200/70 bg-white p-2">{card.icon}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        <SearchPagination
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Cari kode atau catatan..."
          searchAriaLabel={config.searchAriaLabel}
          filters={
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <DatePickerWithRange
                date={date}
                onChange={(next) => {
                  setDate(next);
                  setPage(1);
                }}
                placeholder="Pilih rentang tanggal"
                className="w-full sm:w-[260px]"
              />
              <Select
                value={paidFilter}
                onValueChange={(val: 'all' | 'unpaid' | 'paid') => {
                  setPaidFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-full sm:w-[150px] bg-white h-9 border-slate-300">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Status</SelectItem>
                  <SelectItem value="unpaid">Belum Lunas</SelectItem>
                  <SelectItem value="paid">Lunas</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={sourceFilter}
                onValueChange={(val: 'all' | CashLiabilitySourceBy) => {
                  setSourceFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-full sm:w-[150px] bg-white h-9 border-slate-300">
                  <SelectValue placeholder="Sumber" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Sumber</SelectItem>
                  <SelectItem value="manual">Manual</SelectItem>
                  <SelectItem value="system">Sistem</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={categoryFilter}
                onValueChange={(val: 'all' | CashLiabilityCategory) => {
                  setCategoryFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-full sm:w-[200px] bg-white h-9 border-slate-300">
                  <SelectValue placeholder="Kategori" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Kategori</SelectItem>
                  {LIABILITY_CATEGORY_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value} maxLength={50}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          }
          actions={
            canCreate ? (
              <Button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setIsFormOpen(true);
                }}
                className="w-full sm:w-auto btn-primary"
              >
                <Plus className="mr-2 h-4 w-4" />
                Tambah Data
              </Button>
            ) : null
          }
          page={page}
          perPage={perPage}
          total={meta.total}
          lastPage={meta.lastPage}
          onPageChange={setPage}
          onPerPageChange={(value) => {
            setPerPage(value);
            setPage(1);
          }}
        >
          <BaseTable
            data={items}
            columns={columns}
            loading={query.isLoading || isCompanyLoading}
          />
        </SearchPagination>
      </div>

      <CashLiabilityFormDialog
        open={isFormOpen}
        onOpenChange={(open) => {
          setIsFormOpen(open);
          if (!open) setEditingItem(null);
        }}
        transactionType={transactionType}
        companyId={companyNumber || undefined}
        editingItem={editingItem}
      />

      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Data?</AlertDialogTitle>
            <AlertDialogDescription>
              Data {deleteTarget?.code} akan dihapus dan tidak dapat dikembalikan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleConfirmDelete()}
              disabled={deleteMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {deleteMutation.isPending ? 'Menghapus...' : 'Hapus'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <LaporanHutangPiutangPrintDocument
        reportTitle={config.title}
        transactionType={transactionType}
        data={items}
        template={templatePrint.selectedTemplate}
        fallbackBackground={selectedPrintBackground}
        companyName={getCompanyName(resolvedCompanyId)}
        periodLabel={
          startDate && endDate
            ? `${formatDate(startDate)} - ${formatDate(endDate)}`
            : startDate
              ? formatDate(startDate)
              : 'Semua Periode'
        }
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
        reportName={config.title.toLowerCase()}
      />
    </DashboardLayout>
  );
}
