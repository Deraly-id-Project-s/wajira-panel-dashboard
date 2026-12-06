import { useMemo } from 'react';
import { Package } from 'lucide-react';
import type { CashFlowUnitTransactionSummary } from '@/@types/kas-harian.types';
import type { UnitTransactionDetail, UnitTransactionItem } from '@/@types/unit-transaction.types';
import { Badge } from '@/components/ui/badge';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { ReferenceLink } from '@/components/ui/reference-link';
import { PurchaseDetailCards } from '@/components/features/unit-transaksi/purchase/PurchaseDetailCards';
import PurchaseUnitTable from '@/components/features/unit-transaksi/purchase/PurchaseUnitTable';

interface CashFlowUnitTransactionBoxProps {
  unitTransaction?: CashFlowUnitTransactionSummary | null;
  transactionDate?: string | null;
  slug?: string;
}

export function CashFlowUnitTransactionBox({
  unitTransaction,
  transactionDate,
  slug = '',
}: CashFlowUnitTransactionBoxProps) {
  const mappedItems = useMemo<UnitTransactionItem[]>(
    () =>
      (unitTransaction?.unit_transaction_items ?? []).map((item) => ({
        id: String(item.id),
        unit_transaction_id: String(unitTransaction?.id ?? ''),
        unit_type_id: String(item.unit_type_id),
        unit_type: item.unit_type
          ? {
              id: String(item.unit_type.id),
              code: item.unit_type.code,
              name: item.unit_type.name,
              unit_type: item.unit_type.unit_type,
              unit_model: item.unit_type.unit_model,
            }
          : undefined,
        qty_total: item.qty_total || item.qty || 0,
        price: item.price,
        price_discount: item.price_discount,
        dpp_total_price: item.dpp_total,
        ppn_total_price: item.ppn_total,
        hpp_total_price: item.hpp_total_price,
        bbn_price: item.bbn_price,
        expedition_fee: item.expedition_fee,
        other_fee: item.other_fee,
        price_total: item.sub_total,
      })),
    [unitTransaction?.id, unitTransaction?.unit_transaction_items],
  );

  const mappedDetail = useMemo<UnitTransactionDetail | null>(() => {
    if (!unitTransaction) return null;
    return {
      id: String(unitTransaction.id),
      code: unitTransaction.code,
      type: unitTransaction.type === 'sales' ? 'sales' : 'purchase',
      is_usd_transaction: unitTransaction.is_usd_transaction,
      is_refunded: unitTransaction.is_refunded,
      person_id: String(unitTransaction.person?.id ?? ''),
      person: unitTransaction.person
        ? {
            id: String(unitTransaction.person.id),
            name: unitTransaction.person.name,
            code: unitTransaction.person.code,
          }
        : undefined,
      warehouse: unitTransaction.warehouse
        ? {
            id: String(unitTransaction.warehouse.id),
            name: unitTransaction.warehouse.name,
          }
        : undefined,
      created_at: transactionDate ?? '',
      total_dpp: unitTransaction.total_dpp,
      total_ppn: unitTransaction.total_ppn,
      total_hpp: unitTransaction.total_hpp,
      total_bbn: unitTransaction.total_bbn,
      total_expedition_fee: unitTransaction.total_expedition_fee,
      total_other_fee: unitTransaction.total_other_fee,
      total_operational_fee: unitTransaction.total_operational_fee,
      total_discount: unitTransaction.total_discount,
      bruto_total: unitTransaction.total_bruto,
      bbn_price_total: unitTransaction.total_bbn,
      expedition_total: unitTransaction.total_expedition_fee,
      other_fee_total: unitTransaction.total_other_fee,
      unit_transaction_items: mappedItems,
    } as unknown as UnitTransactionDetail;
  }, [unitTransaction, transactionDate, mappedItems]);

  if (!unitTransaction || !mappedDetail) return null;

  const isSales = unitTransaction.type === 'sales';
  const detailRoute = slug
    ? `/dashboard/${slug}/transaksi/${isSales ? 'penjualan-unit' : 'pembelian-unit'}/${unitTransaction.id}`
    : undefined;

  return (
    <CollapsibleBox
      title="Detail Unit Transaksi"
      description="Informasi unit transaksi yang tertaut dengan kas harian"
      icon={Package}
      defaultExpanded
      actions={
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700 text-xs">
            {isSales ? 'Penjualan Unit' : 'Pembelian Unit'}
          </Badge>
          {detailRoute && (
            <ReferenceLink href={detailRoute} className="text-xs font-semibold">
              Buka Detail
            </ReferenceLink>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        <PurchaseDetailCards
          data={mappedDetail}
          unitItems={mappedItems}
          hideBilling
        />

        <PurchaseUnitTable
          purchaseId={String(unitTransaction.id)}
          slug={slug}
          canEdit={false}
          canDelete={false}
          isUsdTransaction={unitTransaction.is_usd_transaction}
          readOnly
          hideWrapper
          initialItems={mappedItems}
        />
      </div>
    </CollapsibleBox>
  );
}
