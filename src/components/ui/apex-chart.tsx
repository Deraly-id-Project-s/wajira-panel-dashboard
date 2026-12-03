'use client';

import { useEffect, useMemo, useRef } from 'react';
import type ApexCharts from 'apexcharts';
import type { ApexOptions } from 'apexcharts';
import { cn } from '@/lib/utils';

export type ApexChartType = NonNullable<ApexOptions['chart']>['type'];

export interface ApexChartProps {
  type: ApexChartType;
  series: NonNullable<ApexOptions['series']>;
  options?: ApexOptions;
  height?: number | string;
  width?: number | string;
  className?: string;
}

/**
 * Wrapper reusable ApexCharts yang aman untuk SSR Next.js (client-only dynamic import).
 */
export function ApexChart({
  type,
  series,
  options,
  height = 280,
  width = '100%',
  className,
}: ApexChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ApexCharts | null>(null);
  const prevTypeRef = useRef<ApexChartType | undefined>(type);

  const mergedOptions = useMemo<ApexOptions>(
    () => ({
      ...options,
      series,
      chart: {
        fontFamily: 'inherit',
        toolbar: { show: false },
        ...options?.chart,
        type,
        height,
        width,
      },
    }),
    [options, series, type, height, width],
  );

  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;

    const renderOrUpdate = async () => {
      if (chartRef.current && prevTypeRef.current === type) {
        await chartRef.current.updateOptions(mergedOptions, true, true);
        return;
      }

      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }

      const ApexChartsClass = (await import('apexcharts')).default;
      if (cancelled || !containerRef.current) return;

      const instance = new ApexChartsClass(containerRef.current, mergedOptions);
      chartRef.current = instance;
      prevTypeRef.current = type;
      await instance.render();
    };

    void renderOrUpdate();

    return () => {
      cancelled = true;
    };
  }, [mergedOptions, type]);

  useEffect(() => {
    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, []);

  return <div ref={containerRef} className={cn('w-full', className)} />;
}
