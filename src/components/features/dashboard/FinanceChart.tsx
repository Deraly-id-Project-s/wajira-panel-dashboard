import { useMemo, useState } from 'react';
import type { ApexOptions } from 'apexcharts';
import { useQuery } from '@tanstack/react-query';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { ApexChart } from '@/components/ui/apex-chart';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { AccountOverview, Currency, FinanceSeriesPoint, FinanceSeriesValues } from '@/@types/dashboard';
import { useCompany } from '@/contexts/CompanyContext';
import { dashboardService } from '@/lib/api/dashboard.service';
import { formatCompactNumber } from '@/lib/utils/format';
import { TrendingUp } from 'lucide-react';

interface FinanceChartProps {
  data: FinanceSeriesPoint[];
  accounts?: AccountOverview[];
  isLoading?: boolean;
  startDate?: string | null;
  endDate?: string | null;
}

type ChartMode = 'both' | 'income' | 'expense';
type TransactionType = 'all' | 'sales' | 'purchase';

const DEFAULT_ACCOUNTS: Array<{ code: string; name: string; currency: Currency }> = [
  { code: 'bca_usd', name: 'BCA USD', currency: 'USD' },
  { code: 'bca_idr', name: 'BCA IDR', currency: 'IDR' },
  { code: 'cash_idr', name: 'CASH IDR', currency: 'IDR' },
];

const SERIES_COLOR_PALETTE: Array<{ debetColor: string; kreditColor: string }> = [
  { debetColor: '#0F766E', kreditColor: '#DC2626' },
  { debetColor: '#16A34A', kreditColor: '#EA580C' },
  { debetColor: '#2563EB', kreditColor: '#B0160D' },
  { debetColor: '#D97706', kreditColor: '#9333EA' },
  { debetColor: '#0891B2', kreditColor: '#BE123C' },
  { debetColor: '#4F46E5', kreditColor: '#B45309' },
];

const CODE_COLOR_MAP: Record<string, { debetColor: string; kreditColor: string }> = {
  bca_usd: { debetColor: '#2563EB', kreditColor: '#B0160D' },
  bca_idr: { debetColor: '#16A34A', kreditColor: '#EA580C' },
  cash_idr: { debetColor: '#0F766E', kreditColor: '#DC2626' },
  bsi_sar: { debetColor: '#D97706', kreditColor: '#9333EA' },
  petty_cash: { debetColor: '#0891B2', kreditColor: '#BE123C' },
};

const tooltipFormatter = (value: number) => new Intl.NumberFormat('id-ID').format(value);

const getCurrencyPrefix = (currency: Currency): string => {
  if (currency === 'USD') return '$ ';
  if (currency === 'IDR') return 'Rp ';
  return `${currency} `;
};

const getSeriesValueByCode = (values: FinanceSeriesValues, code: string): number => {
  if (values.byCode && values.byCode[code] !== undefined) {
    return Number(values.byCode[code]) || 0;
  }
  if (code === 'bca_usd') return Number(values.bcaUsd) || 0;
  if (code === 'bca_idr') return Number(values.bcaIdr) || 0;
  if (code === 'cash_idr' || code === 'cash') return Number(values.cash) || 0;
  return 0;
};

/**
 * Resolve the correct FinanceSeriesValues from a series point.
 *
 * Backward compatible:
 * - If item[mode][transactionType] exists → use nested structure
 * - Otherwise → fallback to flat item[mode] (old data shape)
 */
function resolveSeriesValues(
  item: FinanceSeriesPoint,
  mode: 'income' | 'expense',
  transactionType: TransactionType,
): FinanceSeriesValues {
  const modeData = item[mode];
  if (transactionType !== 'all') {
    const nested = modeData[transactionType];
    if (nested) return nested;
  }
  return {
    bcaUsd: modeData.bcaUsd,
    bcaIdr: modeData.bcaIdr,
    cash: modeData.cash,
    byCode: modeData.byCode,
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

export function FinanceChart({ data, accounts, isLoading, startDate, endDate }: FinanceChartProps) {
  const { companyId } = useCompany();
  const [mode, setMode] = useState<ChartMode>('both');
  const [transactionType, setTransactionType] = useState<TransactionType>('all');

  const filteredStatsQuery = useQuery({
    queryKey: ['billing-stats-chart', companyId, transactionType, startDate, endDate],
    queryFn: async () => {
      const stats = await dashboardService.getBillingStats({
        company_id: companyId as string,
        start_date: startDate,
        end_date: endDate,
        type: transactionType === 'all' ? undefined : transactionType,
      });
      return {
        accounts: dashboardService.transformToAccounts(stats),
        series: dashboardService.generateChartData(stats),
      };
    },
    enabled: Boolean(companyId) && transactionType !== 'all',
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const activeSeriesData = useMemo(
    () => (transactionType === 'all' ? data : (filteredStatsQuery.data?.series ?? [])),
    [data, filteredStatsQuery.data, transactionType],
  );
  const activeAccounts = useMemo(() => {
    const source = transactionType === 'all' ? accounts : filteredStatsQuery.data?.accounts;
    if (source && source.length > 0) {
      return source.map((acc) => ({
        code: acc.code || acc.id,
        name: acc.name,
        currency: acc.currency,
      }));
    }
    return DEFAULT_ACCOUNTS;
  }, [accounts, filteredStatsQuery.data?.accounts, transactionType]);

  const chartLoading = isLoading || (transactionType !== 'all' && filteredStatsQuery.isLoading);

  const seriesMetaList = useMemo(() => {
    const items: Array<{
      name: string;
      code: string;
      currency: Currency;
      direction: 'debet' | 'kredit';
      color: string;
      dashArray: number;
    }> = [];

    activeAccounts.forEach((account, idx) => {
      const palette =
        CODE_COLOR_MAP[account.code] ?? SERIES_COLOR_PALETTE[idx % SERIES_COLOR_PALETTE.length];

      if (mode === 'both' || mode === 'income') {
        items.push({
          name: `${account.name} (Debet)`,
          code: account.code,
          currency: account.currency,
          direction: 'debet',
          color: palette.debetColor,
          dashArray: 0,
        });
      }
      if (mode === 'both' || mode === 'expense') {
        items.push({
          name: `${account.name} (Kredit)`,
          code: account.code,
          currency: account.currency,
          direction: 'kredit',
          color: palette.kreditColor,
          dashArray: mode === 'both' ? 5 : 0,
        });
      }
    });

    return items;
  }, [activeAccounts, mode]);

  const categories = useMemo(
    () => (activeSeriesData || []).map((item) => item.month),
    [activeSeriesData],
  );

  const chartSeries = useMemo(
    () =>
      seriesMetaList.map((series) => ({
        name: series.name,
        data: (activeSeriesData || []).map((item) => {
          const modeKey = series.direction === 'debet' ? 'income' : 'expense';
          const values = resolveSeriesValues(item, modeKey, transactionType);
          const raw = Math.abs(getSeriesValueByCode(values, series.code));
          return series.direction === 'debet' ? raw : -raw;
        }),
      })),
    [activeSeriesData, seriesMetaList, transactionType],
  );

  const chartOptions = useMemo<ApexOptions>(
    () => ({
      colors: seriesMetaList.map((series) => series.color),
      stroke: {
        curve: 'smooth',
        width: 2.5,
        dashArray: seriesMetaList.map((series) => series.dashArray),
      },
      markers: { size: 4, hover: { size: 6 } },
      dataLabels: { enabled: false },
      grid: { borderColor: '#E5E7EB', strokeDashArray: 3 },
      annotations: {
        yaxis: [
          {
            y: 0,
            borderColor: '#64748B',
            borderWidth: 1.5,
            strokeDashArray: 4,
          },
        ],
      },
      xaxis: {
        categories,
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
        y: {
          formatter: (value: number, opts?: { seriesIndex?: number }) => {
            const meta = opts?.seriesIndex !== undefined ? seriesMetaList[opts.seriesIndex] : undefined;
            const prefix = getCurrencyPrefix(meta?.currency ?? 'IDR');
            const sign = value > 0 ? '+' : value < 0 ? '-' : '';
            return `${sign}${prefix}${tooltipFormatter(Math.abs(value))}`;
          },
        },
      },
      legend: { show: false },
    }),
    [categories, seriesMetaList],
  );

  const filterActions = (
    <div className="flex flex-wrap items-center gap-3">
      {/* Filter 1: Mode (2 Arah / Debet / Kredit) */}
      <div className="flex items-center gap-2">
        <span className="text-xs sm:text-sm font-medium text-slate-600">Tampilkan</span>
        <Select value={mode} onValueChange={(val: ChartMode) => setMode(val)}>
          <SelectTrigger className="w-40 sm:w-48 h-9 text-xs sm:text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="both">Debet &amp; Kredit (2 Arah)</SelectItem>
            <SelectItem value="income">Debet (Penambahan)</SelectItem>
            <SelectItem value="expense">Kredit (Pengurangan)</SelectItem>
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
            <SelectItem value="all">Semua</SelectItem>
            <SelectItem value="sales">Penjualan</SelectItem>
            <SelectItem value="purchase">Pembelian</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );

  if (chartLoading) return <SkeletonChart actions={filterActions} />;

  if (!activeSeriesData?.length) {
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

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {seriesMetaList.map((series) => (
            <div key={series.name} className="flex items-center gap-2 text-xs sm:text-sm text-slate-600">
              <span
                className="inline-block h-2.5 w-2.5 rounded-md"
                style={{
                  backgroundColor: series.dashArray ? 'transparent' : series.color,
                  border: series.dashArray ? `2px dashed ${series.color}` : undefined,
                }}
              />
              {series.name}
            </div>
          ))}
        </div>
        <span className="text-xs text-slate-500">
          Atas (+): Debit (Penambahan) • Bawah (-): Kredit (Pengurangan)
        </span>
      </div>
    </CollapsibleBox>
  );
}
