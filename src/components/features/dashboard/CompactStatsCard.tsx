'use client';

import * as React from 'react';
import type { ApexOptions } from 'apexcharts';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { ApexChart } from '@/components/ui/apex-chart';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export type CompactStatsTone = 'primary' | 'blue' | 'emerald' | 'amber' | 'slate' | 'rose';

const TONE_STYLES: Record<CompactStatsTone, { bar: string; iconBg: string; iconText: string; sparkColor: string }> = {
  primary: {
    bar: 'bg-[var(--company-primary,#ed333b)]/85',
    iconBg: 'bg-slate-50 border-slate-200',
    iconText: 'text-[var(--company-primary,#ed333b)]',
    sparkColor: 'var(--company-primary, #ed333b)',
  },
  blue: {
    bar: 'bg-blue-500/80',
    iconBg: 'bg-blue-50 border-blue-100',
    iconText: 'text-blue-600',
    sparkColor: '#2563eb',
  },
  emerald: {
    bar: 'bg-emerald-500/80',
    iconBg: 'bg-emerald-50 border-emerald-100',
    iconText: 'text-emerald-600',
    sparkColor: '#16a34a',
  },
  amber: {
    bar: 'bg-amber-500/80',
    iconBg: 'bg-amber-50 border-amber-100',
    iconText: 'text-amber-600',
    sparkColor: '#d97706',
  },
  slate: {
    bar: 'bg-slate-400/80',
    iconBg: 'bg-slate-100 border-slate-200',
    iconText: 'text-slate-600',
    sparkColor: '#475569',
  },
  rose: {
    bar: 'bg-rose-500/80',
    iconBg: 'bg-rose-50 border-rose-100',
    iconText: 'text-rose-600',
    sparkColor: '#dc2626',
  },
};

export interface CompactStatsCardProps {
  title: string;
  value: number | string;
  unitLabel?: string;
  sublabel?: string;
  tone?: CompactStatsTone;
  deltaPct?: number | null;
  sparklineData?: number[];
  sparklineName?: string;
  icon: React.ComponentType<{ className?: string }>;
  className?: string;
}

export function CompactStatsCard({
  title,
  value,
  unitLabel,
  sublabel,
  tone = 'slate',
  deltaPct,
  sparklineData,
  sparklineName = 'Nilai',
  icon: Icon,
  className,
}: CompactStatsCardProps) {
  const styles = TONE_STYLES[tone];
  const formattedValue =
    typeof value === 'number' ? value.toLocaleString('id-ID') : value;
  const hasSparkline = Array.isArray(sparklineData) && sparklineData.length > 1;
  const hasDelta = typeof deltaPct === 'number' && !Number.isNaN(deltaPct);
  const isPositiveDelta = (deltaPct ?? 0) >= 0;

  const sparklineOptions: ApexOptions = {
    chart: {
      type: 'area',
      sparkline: { enabled: true },
      animations: { enabled: true, speed: 300 },
    },
    stroke: {
      curve: 'smooth',
      width: 1.75,
    },
    fill: {
      type: 'gradient',
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.22,
        opacityTo: 0.02,
        stops: [0, 100],
      },
    },
    colors: [styles.sparkColor],
    tooltip: {
      fixed: { enabled: false },
      x: { show: false },
      y: {
        title: { formatter: () => `${sparklineName}: ` },
        formatter: (val: number) => new Intl.NumberFormat('id-ID').format(val),
      },
      marker: { show: false },
    },
  };

  return (
    <Card
      tabIndex={0}
      className={cn(
        'group relative overflow-hidden rounded-md border border-slate-200 bg-white p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--company-primary,#94a3b8)]/40',
        className,
      )}
    >
      <div className={cn('absolute top-0 left-0 right-0 h-1', styles.bar)} />

      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 space-y-1">
          <p className="truncate text-xs font-medium text-slate-500">{title}</p>
          <p className="text-xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
            {formattedValue}
          </p>
          {(unitLabel || hasDelta) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {unitLabel ? <span className="text-[11px] text-slate-500">{unitLabel}</span> : null}
              {hasDelta ? (
                <span
                  className={cn(
                    'inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-medium tabular-nums',
                    isPositiveDelta
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-rose-200 bg-rose-50 text-rose-700',
                  )}
                >
                  {isPositiveDelta ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
                  {isPositiveDelta ? '+' : ''}
                  {deltaPct!.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%
                </span>
              ) : null}
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <div
            className={cn(
              'flex h-9 w-9 items-center justify-center rounded-md border transition-transform duration-200 group-hover:scale-105',
              styles.iconBg,
            )}
          >
            <Icon className={cn('h-4 w-4', styles.iconText)} />
          </div>
          {sublabel ? (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
              {sublabel}
            </span>
          ) : null}
        </div>
      </div>

      {hasSparkline ? (
        <div className="mt-2.5 h-8 w-full">
          <ApexChart
            type="area"
            height={32}
            options={sparklineOptions}
            series={[{ name: sparklineName, data: sparklineData! }]}
          />
        </div>
      ) : null}
    </Card>
  );
}
