import { toast } from 'sonner';
import type { CashLiabilityItem, CashLiabilityTransactionType } from '@/@types/cash-liability.types';
import { getLiabilityCategoryMeta } from '@/components/features/cash-liability/liability-category.utils';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { formatDate } from '@/components/ui/format-date';
import type { ReportArchiveColumn, ReportArchiveTotal } from '@/lib/report-archive';

export function getLiabilityUserColumnLabel(transactionType: CashLiabilityTransactionType) {
  return transactionType === 'payable' ? 'Ditagih Oleh' : 'Ditagih Dari';
}

export function getLiabilityPersonDisplay(item: CashLiabilityItem) {
  const name = item.person_name || item.person?.name || item.user?.name || '-';
  const subtitle = item.person?.code || item.user?.email || undefined;
  return { name, subtitle };
}

export function getLiabilityArchiveColumns(transactionType: CashLiabilityTransactionType): ReportArchiveColumn[] {
  const columns: ReportArchiveColumn[] = [
    { key: 'code', label: 'Kode Transaksi' },
    { key: 'cash_flow_code', label: 'Kode Kas Harian' },
    { key: 'user', label: getLiabilityUserColumnLabel(transactionType) },
    { key: 'source', label: 'Sumber' },
    { key: 'category', label: 'Kategori' },
    { key: 'date', label: 'Tanggal' },
    { key: 'due_date', label: 'Jatuh Tempo' },
    { key: 'description', label: 'Catatan' },
    { key: 'principal_amount', label: 'Pokok', align: 'right' },
    { key: 'total_paid', label: 'Terbayar', align: 'right' },
  ];

  if (transactionType === 'payable') {
    columns.push({ key: 'remaining_amount', label: 'Sisa', align: 'right' });
  }

  columns.push({ key: 'status', label: 'Status', align: 'center' });
  return columns;
}

export function buildLiabilityArchiveRows(items: CashLiabilityItem[]) {
  return items.map((item) => {
    const currency = item.cash_flow?.is_usd_transaction ? 'usd' : 'idr';
    return {
      code: item.code,
      cash_flow_code: item.cash_flow?.code || '-',
      user: getLiabilityPersonDisplay(item).name,
      source: item.source_by === 'system' ? 'Sistem' : 'Manual',
      category: getLiabilityCategoryMeta(item.liability_category, item.liability_category_label).label,
      date: item.date || item.cash_flow?.date ? formatDate(item.date || item.cash_flow?.date || '') : '-',
      due_date: item.due_date ? formatDate(item.due_date) : '-',
      description: item.description || item.cash_flow?.note || '-',
      principal_amount: currenciesFormat(currency, item.principal_amount),
      total_paid: currenciesFormat(currency, item.total_paid),
      remaining_amount: currenciesFormat(currency, item.remaining_amount),
      status: item.is_paid ? 'Lunas' : item.is_overdue ? 'Jatuh Tempo' : 'Belum Lunas',
    };
  });
}

export function buildLiabilityArchiveTotals({
  transactionType = 'payable',
  principalLabel,
  remainingLabel,
  principalIdr,
  paidIdr,
  remainingIdr,
}: {
  transactionType?: CashLiabilityTransactionType;
  principalLabel: string;
  remainingLabel: string;
  principalIdr: number;
  paidIdr: number;
  remainingIdr: number;
}): ReportArchiveTotal[] {
  const totals: ReportArchiveTotal[] = [
    { key: 'principal_amount', label: principalLabel, value: principalIdr, format: 'currency' },
    { key: 'total_paid', label: 'Total Terbayar', value: paidIdr, format: 'currency' },
  ];

  if (transactionType === 'payable') {
    totals.push({ key: 'remaining_amount', label: remainingLabel, value: remainingIdr, format: 'currency' });
  }

  return totals;
}

export function exportLiabilitiesToCsv({
  items,
  transactionType,
  reportTitle,
  companyName,
  periodLabel,
}: {
  items: CashLiabilityItem[];
  transactionType: CashLiabilityTransactionType;
  reportTitle: string;
  companyName: string;
  periodLabel: string;
}) {
  if (items.length === 0) {
    toast.info('Tidak ada data untuk diexport');
    return;
  }

  const escapeCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const includeRemaining = transactionType === 'payable';
  const headers = [
    'NO',
    'KODE TRANSAKSI',
    'KODE KAS HARIAN',
    getLiabilityUserColumnLabel(transactionType).toUpperCase(),
    'SUMBER',
    'KATEGORI',
    'TANGGAL',
    'JATUH TEMPO',
    'CATATAN',
    'MATA UANG',
    'POKOK',
    'TERBAYAR',
    ...(includeRemaining ? ['SISA'] : []),
    'PROGRES (%)',
    'STATUS',
  ];

  const lines = [
    escapeCell(reportTitle.toUpperCase()),
    escapeCell(companyName),
    escapeCell(`Periode: ${periodLabel}`),
    '',
    headers.map(escapeCell).join(','),
    ...items.map((item, idx) => {
      const currency = item.cash_flow?.is_usd_transaction ? 'USD' : 'IDR';
      const status = item.is_paid ? 'Lunas' : item.is_overdue ? 'Jatuh Tempo' : 'Belum Lunas';
      const category = getLiabilityCategoryMeta(item.liability_category, item.liability_category_label).label;
      const displayDate = item.date || item.cash_flow?.date;
      return [
        idx + 1,
        escapeCell(item.code),
        escapeCell(item.cash_flow?.code || '-'),
        escapeCell(getLiabilityPersonDisplay(item).name),
        escapeCell(item.source_by === 'system' ? 'Sistem' : 'Manual'),
        escapeCell(category),
        escapeCell(displayDate ? formatDate(displayDate) : '-'),
        escapeCell(item.due_date ? formatDate(item.due_date) : '-'),
        escapeCell(item.description || item.cash_flow?.note || '-'),
        escapeCell(currency),
        item.principal_amount,
        item.total_paid,
        ...(includeRemaining ? [item.remaining_amount] : []),
        Number(item.paid_percentage || 0).toFixed(1),
        escapeCell(status),
      ].join(',');
    }),
  ];

  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${reportTitle.replace(/\s+/g, '_')}_${Date.now()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  toast.success(`${reportTitle} berhasil diexport`);
}
