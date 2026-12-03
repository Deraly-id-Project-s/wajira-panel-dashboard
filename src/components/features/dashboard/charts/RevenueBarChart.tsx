import { useMemo } from 'react';
import type { ApexOptions } from 'apexcharts';
import { ApexChart } from '@/components/ui/apex-chart';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { useDashboardData } from '@/hooks/useDashboardData';

/**
 * Revenue Bar Chart - Exact Figma Specifications
 *
 * SPECS:
 * - Height: 400px
 * - Width: 837px
 * - Bar width: 12px
 * - Bar radius: 2px
 * - Bar gap: 17px
 * - Colors: BCA IDR #B0160D, BCA USD #ECB45B, CASH #1C3A58
 * - Y-axis: 0-100, interval 10, font 12px, color #737373
 * - Grid: 1px, #E5E5E5
 */
export function RevenueBarChart() {
  const { data, isLoading } = useDashboardData();
  const monthlyRevenue = useMemo(() => data?.monthlyRevenue || [], [data?.monthlyRevenue]);

  const chartSeries = useMemo(
    () => [
      { name: 'BCA IDR', data: monthlyRevenue.map((item) => Number(item.bcaIdr) || 0) },
      { name: 'BCA USD', data: monthlyRevenue.map((item) => Number(item.bcaUsd) || 0) },
      { name: 'CASH', data: monthlyRevenue.map((item) => Number(item.cash) || 0) },
    ],
    [monthlyRevenue],
  );

  const chartOptions = useMemo<ApexOptions>(
    () => ({
      colors: ['#B0160D', '#ECB45B', '#1C3A58'],
      plotOptions: { bar: { columnWidth: '35%', borderRadius: 2, borderRadiusApplication: 'end' } },
      dataLabels: { enabled: false },
      stroke: { show: true, width: 0 },
      grid: { borderColor: '#E5E5E5', strokeDashArray: 0 },
      xaxis: {
        categories: monthlyRevenue.map((item) => item.month),
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: { style: { colors: '#737373', fontSize: '12px' } },
      },
      yaxis: {
        min: 0,
        max: 100,
        tickAmount: 10,
        labels: { style: { colors: '#737373', fontSize: '12px' } },
      },
      tooltip: { shared: true, intersect: false },
      legend: { show: false },
    }),
    [monthlyRevenue],
  );

  if (isLoading) {
    return (
      <Card className="h-full rounded-md">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Tren Keuangan Bulanan</CardTitle>
        </CardHeader>
        <CardContent className="h-[400px]">
          <div className="h-full animate-pulse rounded-md bg-muted" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full rounded-md shadow-sm" style={{ maxWidth: '837px' }}>
      <CardHeader>
        <CardTitle className="text-base font-semibold">Tren Keuangan Bulanan</CardTitle>
      </CardHeader>

      <CardContent style={{ height: '400px' }}>
        <ApexChart type="bar" series={chartSeries} options={chartOptions} height={320} />
        {/* Legend - Horizontal at bottom */}
        <div className="mx-4 flex items-center justify-center gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '2px',
                backgroundColor: '#B0160D',
              }}
            />
            <span style={{ fontSize: '12px', color: '#737373' }}>BCA IDR</span>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '2px',
                backgroundColor: '#ECB45B',
              }}
            />
            <span style={{ fontSize: '12px', color: '#737373' }}>BCA USD</span>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '2px',
                backgroundColor: '#1C3A58',
              }}
            />
            <span style={{ fontSize: '12px', color: '#737373' }}>CASH</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
