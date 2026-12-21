import { createElement } from 'react';
import { Badge } from '@/components/ui/badge';
import type { CashLiabilityCategory } from '@/@types/cash-liability.types';
import { cn } from '@/lib/utils';

export const LIABILITY_CATEGORY_OPTIONS: Array<{
  value: CashLiabilityCategory;
  label: string;
  badgeClassName: string;
}> = [
  {
    value: 'general',
    label: 'Umum',
    badgeClassName: 'border-slate-200 bg-slate-50 text-slate-700',
  },
  {
    value: 'director',
    label: 'direksi',
    badgeClassName: 'border-purple-200 bg-purple-50 text-purple-700',
  },
  {
    value: 'transaction',
    label: 'Transaksi jual/beli',
    badgeClassName: 'border-blue-200 bg-blue-50 text-blue-700',
  },
  {
    value: 'bank',
    label: 'Bank',
    badgeClassName: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  {
    value: 'lasing',
    label: 'Leasing',
    badgeClassName: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  {
    value: 'employee',
    label: 'Karyawan',
    badgeClassName: 'border-cyan-200 bg-cyan-50 text-cyan-700',
  },
];

export const getLiabilityCategoryMeta = (category?: string | null, fallbackLabel?: string | null) => {
  const normalized = String(category || 'general').toLowerCase() as CashLiabilityCategory;
  const matched = LIABILITY_CATEGORY_OPTIONS.find((item) => item.value === normalized);
  if (matched) {
    return {
      ...matched,
      label: fallbackLabel || matched.label,
    };
  }
  return {
    value: normalized || 'general',
    label: fallbackLabel || category || 'Hutang & Piutang Umum',
    badgeClassName: 'border-slate-200 bg-slate-50 text-slate-700',
  };
};

interface LiabilityCategoryBadgeProps {
  category?: string | null;
  label?: string | null;
  className?: string;
}

export function LiabilityCategoryBadge({ category, label, className }: LiabilityCategoryBadgeProps) {
  const meta = getLiabilityCategoryMeta(category, label);
  return createElement(
    Badge,
    {
      variant: 'outline',
      className: cn('font-medium whitespace-nowrap', meta.badgeClassName, className),
    },
    meta.label,
  );
}
