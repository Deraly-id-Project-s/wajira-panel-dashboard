import * as React from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export type StatsCardTone = 'blue' | 'emerald' | 'amber' | 'slate' | 'rose';

const TONE_STYLES: Record<StatsCardTone, { bar: string; iconBg: string; iconText: string }> = {
  blue: {
    bar: 'bg-blue-500/80',
    iconBg: 'bg-blue-50 border-blue-100',
    iconText: 'text-blue-600',
  },
  emerald: {
    bar: 'bg-emerald-500/80',
    iconBg: 'bg-emerald-50 border-emerald-100',
    iconText: 'text-emerald-600',
  },
  amber: {
    bar: 'bg-amber-500/80',
    iconBg: 'bg-amber-50 border-amber-100',
    iconText: 'text-amber-600',
  },
  slate: {
    bar: 'bg-slate-400/80',
    iconBg: 'bg-slate-100 border-slate-200',
    iconText: 'text-slate-600',
  },
  rose: {
    bar: 'bg-rose-500/80',
    iconBg: 'bg-rose-50 border-rose-100',
    iconText: 'text-rose-600',
  },
};

export interface StatsCardProps {
  title: string;
  value: number;
  tone?: StatsCardTone;
  sublabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  className?: string;
}

export function StatsCard({
  title,
  value,
  tone = 'slate',
  sublabel,
  icon: Icon,
  className,
}: StatsCardProps) {
  const styles = TONE_STYLES[tone];

  return (
    <Card
      className={cn(
        'group relative overflow-hidden rounded-md border border-slate-200 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm',
        className,
      )}
    >
      <div className={cn('absolute top-0 left-0 right-0 h-1.5 transition-opacity duration-200', styles.bar)} />

      <div className="flex items-start justify-between gap-3">
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-md border transition-transform duration-200 group-hover:scale-105',
            styles.iconBg,
          )}
        >
          <Icon className={cn('h-5 w-5', styles.iconText)} />
        </div>
        {sublabel ? (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
            {sublabel}
          </span>
        ) : null}
      </div>

      <div className="mt-4 space-y-1">
        <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {value.toLocaleString('id-ID')}
        </p>
        <p className="text-xs font-medium text-slate-600 sm:text-[13px]">{title}</p>
      </div>
    </Card>
  );
}
