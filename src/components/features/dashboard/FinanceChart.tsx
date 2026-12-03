import { useMemo, useState } from 'react';
import type { ApexOptions } from 'apexcharts';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { ApexChart } from '@/components/ui/apex-chart';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { FinanceSeriesPoint, FinanceSeriesValues } from '@/@types/dashboard';
import { formatCompactNumber } from '@/lib/utils/format';
import { TrendingUp } from 'lucide-react';

interface FinanceChartProps {
  data: FinanceSeriesPoint[];
  isLoading?: boolean;
}

type ChartMode = 'income' | 'expense';
type TransactionType = 'sales' | 'purchase';

const SERIES_META = [
  { key: 'bcaUsd', label: 'BCA USD', color: '#B0160D' },
  { key: 'bcaIdr', label: 'BCA IDR', color: '#ECB45B' },
  { key: 'cash', label: 'CASH IDR', color: '#1C3A58' },
] as const;

const tooltipFormatter = (value: number) => new Intl.NumberFormat('id-ID').format(value);

/**
 * Resolve the correct FinanceSeriesValues from a series point.
 *
 * Backward compatible:
 * - If item[mode][transactionType] exists → use nested structure
 * - Otherwise → fallback to flat item[mode] (old data shape)
 */
function resolveSeriesValues(
  item: FinanceSeriesPoint,
  mode: ChartMode,
  transactionType: TransactionType,
): FinanceSeriesValues {
  const modeData = item[mode];
  const nested = modeData[transactionType];
  if (nested) return nested;
  // Fallback: use flat structure (backward compat)
  return {
    bcaUsd: modeData.bcaUsd,
    bcaIdr: modeData.bcaIdr,
    cash: modeData.cash,
  };
}

function SkeletonChart({ actions }: { actions?: React.ReactNode }) {
  return (
    <CollapsibleBox
      title="Grafik Arus Kas"
      description="Memvisualisasikan pemasukan vs pengeluaran"
      icon={TrendingUp}
      defaultExpanded
      actions={actions}
    >
      <div className="h-80 animate-pulse rounded-md bg-slate-100" />
    </CollapsibleBox>
  );
}

export function FinanceChart({ data, isLoading }: FinanceChartProps) {
  const [mode, setMode] = useState<ChartMode>('income');
  const [transactionType, setTransactionType] = useState<TransactionType>('sales');

  const chartData = useMemo(() => {
    return (data || []).map((item) => {
      const values = resolveSeriesValues(item, mode, transactionType);
      return {
        month: item.month, // Tampilkan label tanggal/hari secara langsung
        'BCA USD': values.bcaUsd,
        'BCA IDR': values.bcaIdr,
        'CASH IDR': values.cash,
      };
    });
  }, [data, mode, transactionType]);

  const chartSeries = useMemo(
    () =>
      SERIES_META.map((series) => ({
        name: series.label,
        data: chartData.map((row) => Number(row[series.label]) || 0),
      })),
    [chartData],
  );

  const chartOptions = useMemo<ApexOptions>(
    () => ({
      colors: SERIES_META.map((series) => series.color),
      stroke: { curve: 'smooth', width: 3 },
      markers: { size: 0, hover: { size: 5 } },
      dataLabels: { enabled: false },
      grid: { borderColor: '#E5E7EB', strokeDashArray: 3 },
      xaxis: {
        categories: chartData.map((row) => row.month),
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: { style: { colors: '#6B7280', fontSize: '12px' } },
      },
      yaxis: {
        labels: {
          style: { colors: '#6B7280', fontSize: '12px' },
          formatter: (value: number) => formatCompactNumber(value),
        },
      },
      tooltip: {
        shared: true,
        intersect: false,
        y: { formatter: (value: number) => `Rp ${tooltipFormatter(value)}` },
      },
      legend: { show: false },
    }),
    [chartData],
  );

  const filterActions = (
    <div className="flex flex-wrap items-center gap-3">
      {/* Filter 1: Mode (Pemasukan / Pengeluaran) */}
      <div className="flex items-center gap-2">
        <span className="text-xs sm:text-sm font-medium text-slate-600">Tampilkan</span>
        <Select value={mode} onValueChange={(val: ChartMode) => setMode(val)}>
          <SelectTrigger className="w-32 sm:w-40 h-9 text-xs sm:text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="income">Pemasukan</SelectItem>
            <SelectItem value="expense">Pengeluaran</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Filter 2: Transaction Type (Penjualan / Pembelian) */}
      <div className="flex items-center gap-2">
        <span className="text-xs sm:text-sm font-medium text-slate-600">Tipe</span>
        <Select value={transactionType} onValueChange={(val: TransactionType) => setTransactionType(val)}>
          <SelectTrigger className="w-32 sm:w-40 h-9 text-xs sm:text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="sales">Penjualan</SelectItem>
            <SelectItem value="purchase">Pembelian</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );

  if (isLoading) return <SkeletonChart actions={filterActions} />;

  if (!data?.length) {
    return (
      <CollapsibleBox
        title="Grafik Arus Kas"
        description="Pilih tipe arus kas untuk melihat trennya."
        icon={TrendingUp}
        defaultExpanded
        actions={filterActions}
      >
        <div className="flex flex-col items-center justify-center py-12">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 mb-4">
            <svg className="h-6 w-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <p className="font-medium text-slate-900 text-lg">Belum ada data grafik</p>
          <p className="text-sm mt-1 text-slate-500">Tidak ada data untuk periode ini</p>
        </div>
      </CollapsibleBox>
    );
  }

  return (
    <CollapsibleBox
      title="Grafik Arus Kas"
      description="Pilih tipe arus kas untuk melihat trennya."
      icon={TrendingUp}
      defaultExpanded
      actions={filterActions}
    >
      <ApexChart type="line" series={chartSeries} options={chartOptions} height={384} />

      <div className="mt-4 flex flex-wrap items-center gap-6">
        {SERIES_META.map((series) => (
          <div key={series.key} className="flex items-center gap-2 text-sm text-slate-600">
            <span className="inline-block h-2.5 w-2.5 rounded-md" style={{ backgroundColor: series.color }} />
            {series.label}
          </div>
        ))}
      </div>
    </CollapsibleBox>
  );
}
