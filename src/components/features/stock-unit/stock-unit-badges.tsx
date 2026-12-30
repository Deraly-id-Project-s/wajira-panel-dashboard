import React from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export const STOCK_CONDITION_CONFIG: Record<string, { label: string; className: string }> = {
  normal: { label: 'Normal', className: 'border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold' },
  minor_damage: { label: 'Minor Damage', className: 'border-amber-200 bg-amber-50 text-amber-700 font-semibold' },
  major_damage: { label: 'Major Damage', className: 'border-red-200 bg-red-50 text-red-700 font-semibold' },
  returned: { label: 'Retur Beli', className: 'border-purple-200 bg-purple-50 text-purple-700 font-semibold' },
  refunded: { label: 'Refund Jual', className: 'border-orange-200 bg-orange-50 text-orange-700 font-semibold' },
  lost: { label: 'Lost', className: 'border-rose-200 bg-rose-50 text-rose-700 font-semibold' },
  in_repair: { label: 'In Repair', className: 'border-blue-200 bg-blue-50 text-blue-700 font-semibold' },
  draft: { label: 'Draft', className: 'border-slate-200 bg-slate-50 text-slate-600 font-medium' },
  cancel: { label: 'Cancel', className: 'border-red-200 bg-red-50 text-red-700 font-medium' },
  rejected: { label: 'Rejected', className: 'border-red-200 bg-red-50 text-red-700 font-medium' },
  prepare: { label: 'Prepare', className: 'border-amber-200 bg-amber-50 text-amber-700 font-medium' },
  inbound_purcase_order: { label: 'Purchase Order', className: 'border-blue-200 bg-blue-50 text-blue-700 font-medium' },
  inbound_incoming_goods: { label: 'In Transit', className: 'border-blue-200 bg-blue-50 text-blue-700 font-medium' },
  inbound_receipt: { label: 'Available', className: 'border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold' },
  inbound_return: { label: 'Refund', className: 'border-orange-200 bg-orange-50 text-orange-700 font-medium' },
  outbound_reserved: { label: 'Reserved', className: 'border-orange-200 bg-orange-50 text-orange-700 font-medium' },
  outbound_in_transit: { label: 'In Transit', className: 'border-indigo-200 bg-indigo-50 text-indigo-700 font-medium' },
  outbound_delivered: { label: 'Delivered', className: 'border-emerald-200 bg-emerald-50 text-emerald-700 font-medium' },
  outbound_return: { label: 'Return', className: 'border-rose-200 bg-rose-50 text-rose-700 font-medium' },
};

export const STOCK_POSITION_CONFIG: Record<string, { label: string; className: string }> = {
  draft: { label: 'Draft', className: 'border-slate-200 bg-slate-50 text-slate-600 font-semibold' },
  cancel: { label: 'Cancel', className: 'border-rose-200 bg-rose-50 text-rose-700 font-semibold' },
  prepare: { label: 'Prepare', className: 'border-amber-200 bg-amber-50 text-amber-700 font-semibold' },
  purchase_order: { label: 'Purchase Order', className: 'border-blue-200 bg-blue-50 text-blue-700 font-semibold' },
  in_transit: { label: 'In Transit', className: 'border-indigo-200 bg-indigo-50 text-indigo-700 font-semibold' },
  receipt: { label: 'Receipt', className: 'border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold' },
};

export function StockAvailabilityBadge({
  inStock,
  isForecast,
  isSoldUnit,
}: {
  inStock?: boolean;
  isForecast?: boolean;
  isSoldUnit?: boolean;
}) {
  if (isForecast) {
    return (
      <Badge variant="outline" className={cn('capitalize', STOCK_CONDITION_CONFIG.draft.className)}>
        Draft
      </Badge>
    );
  }

  return inStock ? (
    <Badge variant="outline" className="capitalize border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold">
      Tersedia
    </Badge>
  ) : (
    <Badge variant="outline" className="capitalize border-rose-200 bg-rose-50 text-rose-700 font-semibold">
      Tidak Tersedia {isSoldUnit && '/ Terjual'}
    </Badge>
  );
}

export function StockConditionBadge({ status }: { status?: string | null }) {
  const key = status || '';
  const config = STOCK_CONDITION_CONFIG[key] ?? {
    label: key ? key.replace(/_/g, ' ') : '-',
    className: 'border-slate-200 bg-slate-50 text-slate-700 font-medium',
  };

  return (
    <Badge variant="outline" className={cn('capitalize', config.className)}>
      {config.label}
    </Badge>
  );
}

export function StockPositionBadge({
  stockState,
  conditionStatus,
  isSoldUnit,
}: {
  stockState?: string | null;
  conditionStatus?: string | null;
  isSoldUnit?: boolean;
}) {
  const stateVal = stockState || 'draft';
  const match = STOCK_POSITION_CONFIG[stateVal] ?? {
    label: stateVal.replace(/_/g, ' '),
    className: 'border-slate-200 bg-slate-50 text-slate-700 font-semibold',
  };

  const isRefund = conditionStatus === 'returned' || conditionStatus === 'refunded';
  const isReceipt = stateVal === 'receipt' || stateVal === 'inbound_receipt';

  return (
    <Badge variant="outline" className={cn('capitalize font-semibold', match.className)}>
      {isReceipt ? (isRefund ? 'Dikembalikan' : (isSoldUnit ? 'Dikirim' : 'Diterima')) : match.label}
    </Badge>
  );
}
