'use client';

import type { ApexOptions } from 'apexcharts';
import { Banknote, CreditCard } from 'lucide-react';
import type { AccountOverview, FinanceSeriesPoint, FinanceSeriesValues } from '@/@types/dashboard';
import { EmptyState } from '@/components/common/EmptyState';
import { SkeletonBlock } from '@/components/common/SkeletonBlock';
import { ApexChart } from '@/components/ui/apex-chart';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { formatMoney } from '@/lib/utils/format';
import { cn } from '@/lib/utils';

interface FinanceOverviewProps {
  accounts: AccountOverview[];
  financeSeries?: FinanceSeriesPoint[];
  isLoading?: boolean;
  isError?: boolean;
}

type PaletteKey = 'cash' | 'USD' | 'IDR' | 'SAR';

const PALETTE: Record<PaletteKey, { bg: string; text: string; sparkColor: string }> = {
  cash: { bg: 'bg-emerald-50 border-emerald-100', text: 'text-emerald-700', sparkColor: '#16a34a' },
  USD: { bg: 'bg-blue-50 border-blue-100', text: 'text-blue-700', sparkColor: '#2563eb' },
  IDR: { bg: 'bg-rose-50 border-rose-100', text: 'text-[var(--company-primary,#dc2626)]', sparkColor: 'var(--company-primary, #dc2626)' },
  SAR: { bg: 'bg-amber-50 border-amber-100', text: 'text-amber-700', sparkColor: '#d97706' },
};

function getSeriesAmountByCode(values: FinanceSeriesValues, code?: string): number {
  if (!code) return 0;
  if (values.byCode && values.byCode[code] !== undefined) {
    return Number(values.byCode[code]) || 0;
  }
  if (code === 'bca_usd') return Number(values.bcaUsd) || 0;
  if (code === 'bca_idr') return Number(values.bcaIdr) || 0;
  if (code === 'cash_idr' || code === 'cash') return Number(values.cash) || 0;
  return 0;
}

function buildAccountTrendSeries(account: AccountOverview, financeSeries: FinanceSeriesPoint[]): number[] {
  if (financeSeries.length > 1) {
    const netSeries = financeSeries.map((point) => {
      const income = getSeriesAmountByCode(point.income, account.code);
      const expense = getSeriesAmountByCode(point.expense, account.code);
      return income - expense;
    });
    if (netSeries.some((value) => value !== 0)) {
      return netSeries;
    }
  }
  return [account.openingBalance, account.openingBalance + account.debit, account.closingBalance];
}

function InfoRow({
  label,
  value,
  currency,
  colorClass = 'text-slate-900',
}: {
  label: string;
  value: number;
  currency: AccountOverview['currency'];
  colorClass?: string;
}) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="font-medium uppercase tracking-wide text-slate-500">{label}</span>
      <span className={cn('font-semibold text-right tabular-nums whitespace-nowrap', colorClass)}>
        {formatMoney(value, currency)}
      </span>
    </div>
  );
}

function AccountCard({
  account,
  financeSeries = [],
}: {
  account: AccountOverview;
  financeSeries?: FinanceSeriesPoint[];
}) {
  const Icon = account.type === 'cash' ? Banknote : CreditCard;
  const paletteKey: PaletteKey = account.type === 'cash' ? 'cash' : account.currency;
  const color = PALETTE[paletteKey] ?? PALETTE.IDR;
  const trendData = buildAccountTrendSeries(account, financeSeries);

  const sparklineOptions: ApexOptions = {
    chart: {
      type: 'area',
      sparkline: { enabled: true },
      animations: { enabled: true, speed: 350 },
    },
    stroke: {
      curve: 'smooth',
      width: 2,
    },
    fill: {
      type: 'gradient',
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.24,
        opacityTo: 0.02,
        stops: [0, 100],
      },
    },
    colors: [color.sparkColor],
    tooltip: {
      fixed: { enabled: false },
      x: { show: false },
      y: {
        title: { formatter: () => `${account.name}: ` },
        formatter: (val: number) => formatMoney(val, account.currency),
      },
      marker: { show: false },
    },
  };

  return (
    <Card
      tabIndex={0}
      className="group flex h-full flex-col justify-between gap-3 rounded-md border border-slate-200 bg-white p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--company-primary,#94a3b8)]/40"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-md border', color.bg)}>
            <Icon className={cn('h-4 w-4', color.text)} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{account.name}</p>
            <p className="truncate text-xs text-slate-500">{account.subtitle}</p>
          </div>
        </div>
        <Badge
          variant="outline"
          className="shrink-0 rounded-full border-slate-200 bg-slate-50 px-2 py-0 text-[10px] font-semibold text-slate-600"
        >
          {account.currency}
        </Badge>
      </div>

      <div className="h-10 w-full">
        <ApexChart
          type="area"
          height={40}
          options={sparklineOptions}
          series={[{ name: account.name, data: trendData }]}
        />
      </div>

      <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
        <InfoRow label="Saldo Awal" value={account.openingBalance} currency={account.currency} />
        <InfoRow label="Debet" value={account.debit} currency={account.currency} colorClass="text-emerald-600" />
        <InfoRow label="Kredit" value={account.credit} currency={account.currency} colorClass="text-rose-600" />
      </div>

      <div className="btn-primary! flex items-center justify-between rounded-md px-3 py-2 text-white shadow-xs">
        <span className="text-[11px] font-semibold uppercase tracking-wide">Saldo Akhir</span>
        <span className="text-sm font-bold tabular-nums">{formatMoney(account.closingBalance, account.currency)}</span>
      </div>
    </Card>
  );
}

export function FinanceOverview({ accounts, financeSeries = [], isLoading, isError }: FinanceOverviewProps) {
  if (isLoading) {
    return <SkeletonBlock variant="stats-grid" count={3} className="lg:grid-cols-3" />;
  }

  if (isError) {
    return (
      <EmptyState
        variant="error"
        title="Ringkasan kas belum dapat dimuat"
        description="Periksa koneksi Anda lalu muat ulang halaman untuk mencoba kembali."
      />
    );
  }

  if (!accounts?.length) {
    return (
      <EmptyState
        title="Data akun kas belum tersedia"
        description="Belum ada mutasi kas atau rekening yang tercatat pada periode ini."
      />
    );
  }

  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {accounts.map((account) => (
        <AccountCard key={account.id} account={account} financeSeries={financeSeries} />
      ))}
    </section>
  );
}
