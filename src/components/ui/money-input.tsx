import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { formatMoneyInput, parseMoneyInput } from '@/lib/utils/money-input';

const MULTIPLIER_PRESETS = [
  { label: 'K', factor: 1_000, title: 'Lengkapi 3 digit nol (Ribu)' },
  { label: 'Jt', factor: 1_000_000, title: 'Lengkapi 6 digit nol (Juta)' },
] as const;

type MoneyInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'max'> & {
  value?: number | null;
  max?: number;
  onChangeValue: (value: number) => void;
  currency?: 'IDR' | 'USD' | 'idr' | 'usd' | string;
  currencySymbol?: string | null;
  showMillionButton?: boolean;
};

export function MoneyInput({
  value,
  max,
  onChangeValue,
  onChange,
  currency = 'IDR',
  currencySymbol,
  showMillionButton = true,
  className,
  disabled,
  readOnly,
  ...rest
}: MoneyInputProps) {
  const normalizedCurrency = String(currency ?? 'IDR').trim().toUpperCase() || 'IDR';
  const isIdr = normalizedCurrency === 'IDR';
  const display =
    value === null || value === undefined
      ? ''
      : formatMoneyInput(value.toString(), normalizedCurrency, currencySymbol);
  const currentNumeric = parseMoneyInput(value ?? 0, normalizedCurrency);

  const clampToMax = (numeric: number) => {
    if (max !== undefined && max !== null && max >= 0 && numeric > max) {
      return max;
    }
    return numeric;
  };

  const emitChange = (numeric: number, formatted: string, baseEvent?: React.ChangeEvent<HTMLInputElement>) => {
    onChangeValue(numeric);
    if (!onChange) return;
    const syntheticEvent = baseEvent
      ? ({ ...baseEvent, target: { ...baseEvent.target, value: formatted } } as React.ChangeEvent<HTMLInputElement>)
      : ({ target: { value: formatted } } as React.ChangeEvent<HTMLInputElement>);
    onChange(syntheticEvent);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawNumeric = parseMoneyInput(e.target.value, normalizedCurrency);
    const numeric = clampToMax(rawNumeric);
    const formatted =
      numeric !== rawNumeric
        ? formatMoneyInput(numeric.toString(), normalizedCurrency, currencySymbol)
        : formatMoneyInput(e.target.value, normalizedCurrency, currencySymbol);
    emitChange(numeric, formatted, e);
  };

  const handleMultiply = (factor: number) => {
    if (currentNumeric <= 0) return;
    const multiplied = isIdr
      ? Math.round(currentNumeric * factor)
      : currentNumeric * factor;
    const numeric = clampToMax(multiplied);
    const formatted = formatMoneyInput(numeric.toString(), normalizedCurrency, currencySymbol);
    emitChange(numeric, formatted);
  };

  const inputElement = (
    <Input
      type="text"
      inputMode={isIdr ? 'numeric' : 'decimal'}
      value={display}
      onChange={handleChange}
      disabled={disabled}
      readOnly={readOnly}
      className={cn(showMillionButton && 'flex-1 min-w-0', className)}
      {...rest}
    />
  );

  if (!showMillionButton) {
    return inputElement;
  }

  return (
    <div className="flex w-full items-stretch gap-1">
      {inputElement}
      {MULTIPLIER_PRESETS.map((preset) => (
        <Button
          key={preset.label}
          type="button"
          variant="outline"
          onClick={() => handleMultiply(preset.factor)}
          disabled={disabled || readOnly || currentNumeric <= 0}
          title={preset.title}
          className="h-auto w-auto shrink-0 px-2.5 text-xs font-semibold"
        >
          {preset.label}
        </Button>
      ))}
    </div>
  );
}
