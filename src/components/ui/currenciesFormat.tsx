import { resolveCurrencyPrefix } from '@/lib/utils/money-input';

export function currenciesFormat(
  currency: 'idr' | 'usd' | number | string,
  value?: number | string | undefined | null,
  currencySymbol?: string | null,
): string {
  let curr = 'idr';
  let val: number | string | undefined | null = value;

  if (
    typeof currency === 'number' ||
    (!isNaN(Number(currency)) && typeof currency === 'string' && value === undefined)
  ) {
    val = currency;
    curr = 'idr';
  } else if (typeof currency === 'string') {
    curr = currency.trim().toLowerCase() || 'idr';
  }

  const numericValue = typeof val === 'string' ? Number(val) : val;
  const safeValue =
    numericValue === undefined || numericValue === null || Number.isNaN(numericValue)
      ? 0
      : numericValue;

  if (curr === 'idr') {
    const prefix = currencySymbol?.trim() ? `${currencySymbol.trim()} ` : 'Rp. ';
    const parts = safeValue.toFixed(2).split('.');
    const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${prefix}${integerPart},${parts[1]}`;
  }

  const prefix = resolveCurrencyPrefix(curr, currencySymbol);
  const parts = safeValue.toFixed(2).split('.');
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${prefix}${integerPart}.${parts[1]}`;
}

export default currenciesFormat;
