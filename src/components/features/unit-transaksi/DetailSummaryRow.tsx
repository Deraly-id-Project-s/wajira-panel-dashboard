import * as React from 'react';
import { InfoTooltip } from '@/components/ui/info-tooltip';
import { cn } from '@/lib/utils';

export interface DetailSummaryRowProps {
  label: React.ReactNode;
  value: React.ReactNode;
  tooltip?: React.ReactNode;
  labelClassName?: string;
  valueClassName?: string;
  className?: string;
}

/**
 * Reusable label-value row with an optional InfoTooltip positioned to the left of the nominal value.
 */
export function DetailSummaryRow({
  label,
  value,
  tooltip,
  labelClassName,
  valueClassName,
  className,
}: DetailSummaryRowProps) {
  return (
    <div className={cn('flex items-center justify-between gap-2', className)}>
      <div className="flex items-center gap-1.5 min-w-0">
        {tooltip ? <InfoTooltip content={tooltip} /> : null}
        <span className={labelClassName}>{label}</span>
      </div>
      <span className={cn('text-sm font-semibold text-slate-900 shrink-0', valueClassName)}>{value}</span>
    </div>
  );
}
