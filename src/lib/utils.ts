import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Validates whether a route parameter or identifier is a real, serialized value
 * and not an unhydrated Next.js route template placeholder (e.g. "[id]", "[unitId]")
 * or an invalid path literal.
 */
export function isValidParamId(id?: unknown): id is string {
  if (typeof id !== 'string') return false;
  const trimmed = id.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('[') || trimmed.endsWith(']')) return false;
  if (
    [
      'undefined',
      'null',
      'unit',
      'penjualan-unit',
      'pembelian-unit',
      'detail',
      'create',
      'edit',
    ].includes(trimmed.toLowerCase())
  ) {
    return false;
  }
  return true;
}

export function resolveResourceUuid(
  resource?: { uuid?: string | null; id?: string | number | null } | string | number | null,
): string {
  if (resource == null) return '';
  if (typeof resource === 'string' || typeof resource === 'number') return String(resource);
  return String(resource.uuid || resource.id || '');
}

export function resolveFirstResourceUuid(
  ...resources: Array<{ uuid?: string | null; id?: string | number | null } | string | number | null | undefined>
): string {
  for (const resource of resources) {
    if (resource && typeof resource === 'object' && resource.uuid) {
      return String(resource.uuid);
    }
  }
  for (const resource of resources) {
    const resolved = resolveResourceUuid(resource);
    if (resolved) return resolved;
  }
  return '';
}

export function isReturnedOrRefundedStatus(status?: string | null): boolean {
  const normalized = String(status ?? '').toLowerCase().trim();
  return normalized === 'returned' || normalized === 'refunded';
}

export function isWarehouseUnitDetailCheckboxDisabled(
  item: { status?: string | null } | null | undefined,
  activityState?: string | null,
  isRefundActivity = false,
): boolean {
  if (String(activityState ?? '').toLowerCase() === 'done') {
    return true;
  }
  const isReturnedOrRefunded = isReturnedOrRefundedStatus(item?.status);
  return isRefundActivity ? !isReturnedOrRefunded : isReturnedOrRefunded;
}

// Currency helpers have moved to `@/lib/utils/currency`
export { formatCurrency, formatCurrencyCompact } from './utils/currency';
