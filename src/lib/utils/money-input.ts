function normalizeDecimalString(value: string): string {
  // Strip currency symbol and spaces
  const cleaned = value.replace(/[^0-9.,]/g, '');
  // Standard thousands separator is comma. We strip all commas.
  return cleaned.replace(/,/g, '');
}

/**
 * Resolve display prefix from dynamic currency code and optional API currency_symbol.
 */
export function resolveCurrencyPrefix(currency: string = 'IDR', currencySymbol?: string | null): string {
  const symbol = currencySymbol?.trim();
  if (symbol) return `${symbol} `;
  const code = String(currency || 'IDR').trim().toUpperCase();
  if (code === 'IDR') return 'Rp. ';
  if (code === 'USD') return '$ ';
  return `${code} `;
}

export function formatMoneyInput(
  value: string | number,
  currency: 'IDR' | 'USD' | string = 'IDR',
  currencySymbol?: string | null,
) {
  const code = String(currency ?? 'IDR').trim().toUpperCase() || 'IDR';
  const isIdr = code === 'IDR';
  const prefix = resolveCurrencyPrefix(code, currencySymbol);

  if (!isIdr) {
    const normalized = normalizeDecimalString(String(value));
    if (!normalized) return '';

    const parts = normalized.split('.');
    const integerPart = parts[0] ? Number(parts[0]).toLocaleString('en-US') : '';
    const formatted = parts.length > 1 ? `${integerPart}.${parts[1]}` : integerPart;

    if (!formatted && String(value).includes('.')) return `${prefix}0.`;
    if (!formatted) return '';
    return `${prefix}${formatted}`;
  }

  let strVal = '';
  if (typeof value === 'number') {
    strVal = Math.round(value).toString();
  } else {
    const trimmed = String(value).trim();
    const isRawNumber = /^-?\d+(\.\d+)?$/.test(trimmed);
    if (isRawNumber) {
      strVal = Math.round(parseFloat(trimmed)).toString();
    } else {
      strVal = trimmed.replace(/\D/g, '');
    }
  }

  if (!strVal) return '';
  return `${prefix}${strVal.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export function parseMoneyInput(value: string | number, currency: 'IDR' | 'USD' | string = 'IDR'): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const isIdr = String(currency ?? 'IDR').trim().toUpperCase() === 'IDR';
  if (!isIdr) {
    const normalized = normalizeDecimalString(String(value));
    if (!normalized || normalized === '.') return 0;
    const amount = Number(normalized);
    return Number.isFinite(amount) ? amount : 0;
  }

  const trimmed = String(value).trim();
  const isRawNumber = /^-?\d+(\.\d+)?$/.test(trimmed);
  if (isRawNumber) {
    const parsed = parseFloat(trimmed);
    return Number.isFinite(parsed) ? Math.round(parsed) : 0;
  }

  const normalized = trimmed.replace(/\D/g, '');
  if (!normalized) return 0;
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : 0;
}

/**
 * Membatasi (clamp) nilai angka nominal agar tidak melebihi nilai maksimal (maxLimit).
 * Jika maxLimit ditentukan dan input melebihi maxLimit, nilai akan otomatis diganti menjadi maxLimit.
 */
export function clampMoneyValue(value: number, maxLimit?: number): number {
  const safeVal = Math.max(0, value);
  if (maxLimit !== undefined && maxLimit !== null && maxLimit >= 0) {
    return Math.min(safeVal, maxLimit);
  }
  return safeVal;
}

/**
 * Helper untuk memposting/memproses masukan (input) nominal uang dari komponen form.
 * Mengubah string/number input menjadi number murni dan membatasi nilainya ke maxLimit jika melebihi.
 * 
 * @example
 * const maxAllowed = 5000000;
 * const amount = parseAndClampMoneyInput('10.000.000', maxAllowed); // returns 5000000
 */
export function parseAndClampMoneyInput(value: string | number, maxLimit?: number, currency: string = 'IDR'): number {
  const numericValue = parseMoneyInput(value, currency);
  return clampMoneyValue(numericValue, maxLimit);
}
