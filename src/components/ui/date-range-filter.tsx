'use client';

import { useMemo } from 'react';
import { format, isAfter, isSameDay, isSameMonth, isSameYear, startOfDay, subDays } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { RotateCcw } from 'lucide-react';
import type { DateRange } from 'react-day-picker';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Menghasilkan rentang tanggal default 30 hari terakhir (inklusif hari ini).
 */
export function getDefaultLast30DaysRange(): DateRange {
  const today = startOfDay(new Date());
  return {
    from: subDays(today, 29),
    to: today,
  };
}

/**
 * Mengonversi Date menjadi string ISO YYYY-MM-DD untuk parameter API backend.
 */
export function toIsoDateString(date?: Date): string | undefined {
  if (!date || Number.isNaN(date.getTime())) return undefined;
  return format(date, 'yyyy-MM-dd');
}

/**
 * Memvalidasi rentang tanggal (tanggal mulai tidak boleh melebihi tanggal akhir).
 */
export function validateDateRange(range?: DateRange): string | null {
  if (range?.from && range?.to && isAfter(startOfDay(range.from), startOfDay(range.to))) {
    return 'Tanggal mulai tidak boleh lebih besar dari tanggal akhir.';
  }
  return null;
}

/**
 * Memformat rentang tanggal aktif ke format bahasa Indonesia yang mudah dibaca.
 */
export function formatIndonesianPeriodLabel(range?: DateRange): string {
  if (!range?.from) return 'Semua periode';

  if (!range.to || isSameDay(range.from, range.to)) {
    return `Periode: ${format(range.from, 'd MMMM yyyy', { locale: idLocale })}`;
  }

  if (isSameMonth(range.from, range.to) && isSameYear(range.from, range.to)) {
    return `Periode: ${format(range.from, 'd', { locale: idLocale })}–${format(range.to, 'd MMMM yyyy', { locale: idLocale })}`;
  }

  if (isSameYear(range.from, range.to)) {
    return `Periode: ${format(range.from, 'd MMMM', { locale: idLocale })} – ${format(range.to, 'd MMMM yyyy', { locale: idLocale })}`;
  }

  return `Periode: ${format(range.from, 'd MMMM yyyy', { locale: idLocale })} – ${format(range.to, 'd MMMM yyyy', { locale: idLocale })}`;
}

export interface DateRangeFilterProps {
  value?: DateRange;
  onChange: (range: DateRange | undefined) => void;
  onReset?: () => void;
  placeholder?: string;
  showPeriodBadge?: boolean;
  showResetButton?: boolean;
  className?: string;
  pickerClassName?: string;
}

/**
 * Komponen filter rentang tanggal reusable dengan tampilan bahasa Indonesia,
 * label periode aktif, dan validasi rentang.
 */
export function DateRangeFilter({
  value,
  onChange,
  onReset,
  placeholder = 'Pilih rentang tanggal',
  showPeriodBadge = true,
  showResetButton = true,
  className,
  pickerClassName,
}: DateRangeFilterProps) {
  const errorMessage = useMemo(() => validateDateRange(value), [value]);
  const periodLabel = useMemo(() => formatIndonesianPeriodLabel(value), [value]);
  const hasValue = Boolean(value?.from || value?.to);

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <DatePickerWithRange
          date={value}
          onChange={onChange}
          placeholder={placeholder}
          className={cn('w-full sm:w-[260px]', pickerClassName)}
        />

        {showResetButton && hasValue && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => (onReset ? onReset() : onChange(undefined))}
            className="h-9 rounded-md border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Atur Ulang
          </Button>
        )}

        {showPeriodBadge && !errorMessage && (
          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
            {periodLabel}
          </span>
        )}
      </div>

      {errorMessage && (
        <p className="text-xs font-medium text-rose-600" role="alert">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
