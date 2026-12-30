'use client';

import type { ReactNode } from 'react';
import type { ApexOptions } from 'apexcharts';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ApexChart } from '@/components/ui/apex-chart';
import { cn } from '@/lib/utils';

export interface StatsCardProps {
  title: string;
  value: string | number;
  unitLabel?: string;
  icon?: ReactNode;
  iconContainerClassName?: string;
  deltaPct?: number | null;
  deltaContext?: string;
  sparklineData?: number[];
  sparklineColor?: string;
  sparklineName?: string;
  isLoading?: boolean;
  isEmpty?: boolean;
  emptyText?: string;
  className?: string;
}

/**
 * Kartu ringkasan metrik reusable dengan dukungan mini sparkline ApexCharts.
 */
export function StatsCard({
  title,
  value,
  unitLabel,
  icon,
  iconContainerClassName = 'bg-slate-100 text-slate-700',
  deltaPct,
  deltaContext = 'vs periode sebelumnya',
  sparklineData,
  sparklineColor = '#ed333b',
  sparklineName = 'Nilai',
  isLoading = false,
  isEmpty = false,
  emptyText = 'Belum ada data',
  className,
}: StatsCardProps) {
  if (isLoading) {
    return (
      <Card
        collapsible={false}
        className={cn(
          'rounded-md border border-slate-200 bg-white p-5 shadow-xs',
          className,
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2 flex-1">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-7 w-36" />
            <Skeleton className="h-3.5 w-24" />
          </div>
          <Skeleton className="h-10 w-10 rounded-full shrink-0" />
        </div>
        <Skeleton className="mt-4 h-12 w-full rounded-md" />
      </Card>
    );
  }

  const hasSparkline = Array.isArray(sparklineData) && sparklineData.length > 1 && !isEmpty;
  const hasDelta = typeof deltaPct === 'number' && !Number.isNaN(deltaPct) && !isEmpty;
  const isPositiveDelta = (deltaPct ?? 0) >= 0;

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
        opacityFrom: 0.28,
        opacityTo: 0.02,
        stops: [0, 100],
      },
    },
    colors: [sparklineColor],
    tooltip: {
      fixed: { enabled: false },
      x: { show: false },
      y: {
        title: {
          formatter: () => `${sparklineName}: `,
        },
        formatter: (val: number) =>
          new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(val),
      },
      marker: { show: false },
    },
  };

  return (
    <Card
      collapsible={false}
      className={cn(
        'flex flex-col justify-between rounded-md border border-slate-200 bg-white p-5 shadow-xs transition-all duration-200 hover:shadow-sm',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium text-slate-500 truncate">{title}</p>

          {isEmpty ? (
            <p className="text-lg font-semibold text-slate-400">{emptyText}</p>
          ) : (
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums break-words">
              {value}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {unitLabel && (
              <span className="text-xs text-slate-500">{unitLabel}</span>
            )}

            {hasDelta && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums',
                  isPositiveDelta
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-rose-200 bg-rose-50 text-rose-700',
                )}
                title={deltaContext}
              >
                {isPositiveDelta ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {isPositiveDelta ? '+' : ''}
                {new Intl.NumberFormat('id-ID', {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                }).format(deltaPct ?? 0)}
                %
              </span>
            )}
          </div>
        </div>

        {icon && (
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
              iconContainerClassName,
            )}
          >
            {icon}
          </div>
        )}
      </div>

      {hasSparkline ? (
        <div className="mt-3 -mx-1">
          <ApexChart
            type="area"
            height={48}
            series={[{ name: sparklineName, data: sparklineData }]}
            options={sparklineOptions}
          />
        </div>
      ) : (
        <div className="mt-3 flex h-12 items-end">
          <span className="text-[11px] text-slate-400">
            {isEmpty ? 'Tidak ada tren harian pada periode ini' : 'Tren harian akan tampil jika tersedia lebih dari 1 hari'}
          </span>
        </div>
      )}
    </Card>
  );
}
