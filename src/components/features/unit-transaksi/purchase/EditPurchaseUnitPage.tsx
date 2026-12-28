'use client';


import { useRouter } from 'next/router';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { UnitTransactionForm } from '@/components/features/unit-transaksi/UnitTransactionForm';
import { usePurchaseById, useUpdateUnitTransactionDocumentTemplate } from '@/hooks/useUnitTransaction';
import {
  usePurchaseUnitItems,
  useUpdateUnitItem,
} from '@/hooks/useUnitTransactionItem';
import { useUnitTransactionItemById } from '@/hooks/useUnitItemDetail';
import { toast } from 'sonner';
import type { UnitTransactionFormValues } from '@/types/unit-transaction.types';
import { LoadingState } from '@/components/ui/loading-state';
import { isUnitUsdTransaction } from '@/utils/payment-helpers';
import { resolveResourceUuid } from '@/lib/utils';

const parseApiError = (err: any): string => {
  const details = err?.details ?? err?.response?.data?.errors;

  if (typeof details === 'string') return details;

  if (details && typeof details === 'object') {
    return Object.entries(details)
      .map(
        ([field, value]) =>
          `${field}: ${Array.isArray(value) ? value[0] : String(value)}`
      )
      .join(', ');
  }

  const responseMessage = err?.response?.data?.message;
  if (typeof responseMessage === 'string' && responseMessage.trim()) return responseMessage;

  return err?.message || 'Gagal memperbarui unit';
};

export default function EditPurchaseUnitPage() {
  const router = useRouter();
  const { slug, id, unitId } = router.query;

  const { data: purchase, isLoading } = usePurchaseById(id as string);
  const { data: unitItems, isLoading: isUnitLoading } = usePurchaseUnitItems(purchase?.id);
  const { data: singleUnitItem, isLoading: isSingleItemLoading } = useUnitTransactionItemById(unitId as string);
  const updateUnitMutation = useUpdateUnitItem();
  const updateTemplateMutation = useUpdateUnitTransactionDocumentTemplate();

  const unit = singleUnitItem ?? unitItems?.data?.find((item) => resolveResourceUuid(item) === String(unitId) || item.id === String(unitId));
  const parentTransactionId = String(unit?.unit_transaction_id ?? purchase?.id ?? id ?? '');
  const parentTransactionRouteId = resolveResourceUuid(purchase) || String(id ?? '');

  const isUsd = isUnitUsdTransaction(purchase ?? (unit as any)?.unit_transaction ?? unit);

  const excludedTypeUnitIds = (unitItems?.data ?? [])
    .filter((item) => {
      const isSameItem =
        resolveResourceUuid(item) === String(unitId) ||
        item.id === String(unitId) ||
        (unit?.id !== undefined && String(item.id) === String(unit.id));
      return !isSameItem && Boolean(item.unit_type_id);
    })
    .map((item) => String(item.unit_type_id));

  const handleSubmit = async (data: UnitTransactionFormValues) => {
    try {
      if (!unitId) {
        toast.error('Unit item tidak ditemukan');
        return;
      }

      const selectedTypeUnitId = data.unitTypeId !== undefined && data.unitTypeId !== null ? String(data.unitTypeId) : '';
      const qty = Number(data.qty ?? 0);
      const price = Number(data.price ?? 0);
      const bbn = Number(data.bbnPrice ?? 0);
      const expedition = Number(data.expeditionFee ?? 0);
      const other = Number(data.otherFee ?? 0);

      if (!Number.isFinite(qty) || qty <= 0) {
        toast.error('Qty wajib lebih dari 0');
        return;
      }

      if (![price, bbn, expedition, other].every((v) => Number.isFinite(v) && v >= 0)) {
        toast.error('Harga dan biaya harus berupa angka valid');
        return;
      }

      if (selectedTypeUnitId && excludedTypeUnitIds.includes(selectedTypeUnitId)) {
        toast.error('Tipe unit sudah digunakan oleh item lain di transaksi ini');
        return;
      }

      const currentTypeUnitId = unit?.unit_type_id ? String(unit.unit_type_id) : '';
      const currentQty = Number(unit?.qty_total ?? 0);
      const currentPrice = Number(unit?.price ?? 0);
      const currentBbn = Number(unit?.bbn_price ?? 0);
      const currentExpedition = Number(unit?.expedition_fee ?? 0);
      const currentOther = Number(unit?.other_fee ?? 0);
      const currentPriceUsd = Number(unit?.price_usd ?? 0);
      const currentPricePerUnitUsd = Number(unit?.price_per_unit_usd ?? 0);

      const priceUsd = Number(data.priceUsd ?? 0);
      const pricePerUnitUsd = Number(data.pricePerUnitUsd ?? 0);

      const isSame = (a: number, b: number) => Math.abs(a - b) < 0.000001;

      const maxCapacity = Number(purchase?.max_capacity ?? 0);
      const totalQtyAllItems = (unitItems?.data ?? []).reduce((acc, item) => acc + Number(item.qty_total ?? 0), 0);
      const remainingCapacityForThisItem = Math.max(0, maxCapacity - (totalQtyAllItems - currentQty));

      if (maxCapacity > 0 && qty > remainingCapacityForThisItem) {
        toast.error(`Qty melebihi kapasitas sisa transaksi. Sisa kapasitas untuk item ini: ${remainingCapacityForThisItem}`);
        return;
      }

      const payload: any = {
        unit_transaction_id: parentTransactionId,
      };

      if (selectedTypeUnitId && selectedTypeUnitId !== currentTypeUnitId) {
        payload.unit_type_id = selectedTypeUnitId;
      }
      if (!isSame(qty, currentQty)) {
        payload.qty_total = qty;
      }
      if (!isSame(price, currentPrice)) {
        payload.price = price;
      }
      if (!isSame(bbn, currentBbn)) {
        payload.bbn_price = bbn;
      }
      if (!isSame(expedition, currentExpedition)) {
        payload.expedition_fee = expedition;
      }
      if (!isSame(other, currentOther)) {
        payload.other_fee = other;
      }
      if (!isSame(priceUsd, currentPriceUsd)) {
        payload.price_usd = priceUsd;
      }
      if (!isSame(pricePerUnitUsd, currentPricePerUnitUsd)) {
        payload.price_per_unit_usd = pricePerUnitUsd;
      }

      const currentPriceDiscount = Number(unit?.price_discount ?? (unit as any)?.discount ?? 0);
      const currentPriceUsdDiscount = Number((unit as any)?.price_discount_usd ?? unit?.price_usd_discount ?? (unit as any)?.usd_discount ?? 0);
      const priceDiscount = Number(data.price_discount ?? (data as any)?.discount ?? 0) || 0;
      const priceUsdDiscount = Number((data as any)?.price_discount_usd ?? data.price_usd_discount ?? (data as any)?.usd_discount ?? 0) || 0;

      if (!isSame(priceDiscount, currentPriceDiscount)) {
        payload.price_discount = priceDiscount;
        payload.discount = priceDiscount;
      }
      if (!isSame(priceUsdDiscount, currentPriceUsdDiscount)) {
        payload.price_usd_discount = priceUsdDiscount;
        payload.usd_discount = priceUsdDiscount;
      }

      const currentDppTaxId = unit?.dpp_tax_id ? Number(unit.dpp_tax_id) : 0;
      const currentPpnTaxId = unit?.ppn_tax_id ? Number(unit.ppn_tax_id) : 0;
      const newDppTaxId = data.dppTaxVersionId ? Number(data.dppTaxVersionId) : 0;
      const newPpnTaxId = data.ppnTaxVersionId ? Number(data.ppnTaxVersionId) : 0;

      if (newDppTaxId !== currentDppTaxId) {
        payload.dpp_tax_id = newDppTaxId || undefined;
      }
      if (newPpnTaxId !== currentPpnTaxId) {
        payload.ppn_tax_id = newPpnTaxId || undefined;
      }

      if (data.usd_costs !== undefined) {
        payload.usd_costs = data.usd_costs;
      }

      const hasChanges = Object.keys(payload).length > 1;
      if (!hasChanges) {
        toast.info('Tidak ada perubahan data');
        return;
      }

      await updateUnitMutation.mutateAsync({
        id: String(unitId),
        payload,
      });
      if ((data.documentTemplateId ?? null) !== (purchase?.documentTemplateId ?? null)) {
        await updateTemplateMutation.mutateAsync({ id: parentTransactionRouteId, documentTemplateId: data.documentTemplateId ?? null });
      }

      toast.success('Unit berhasil diperbarui');
      router.push(`/dashboard/${slug}/transaksi/pembelian-unit/${encodeURIComponent(parentTransactionRouteId)}`);
    } catch (err: any) {
      toast.error(parseApiError(err));
    }
  };

  if (isLoading || isUnitLoading || isSingleItemLoading) {
    return (
      <DashboardLayout>
        <LoadingState variant="page" />
      </DashboardLayout>
    );
  }

  if (!purchase) return null;

  if (!unit) {
    return (
      <DashboardLayout>
        <div className="flex h-[50vh] flex-col items-center justify-center gap-4">
          <p className="text-muted-foreground">Unit item tidak ditemukan</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: 'Pembelian Unit', onClick: () => router.push(`/dashboard/${slug}/transaksi/pembelian-unit`) },
            { label: 'Detail Pembelian', onClick: () => router.push(`/dashboard/${slug}/transaksi/pembelian-unit/${parentTransactionId}`) },
            { label: 'Edit Unit Tipe Pembelian' }
          ]}
          title="Data Pembelian Unit Tipe"
          subtitle={
            <div className="flex flex-wrap items-center gap-2">
              <span>Kode Beli:</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-orange-600 hover:text-orange-700">{purchase.code}</span>
              {isUsd && (
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-300">
                  Transaksi USD
                </span>
              )}
            </div>
          }
          onBack={() => router.back()}
        />

        <Card className="rounded-md">
          <CardContent className="p-6">
            <UnitTransactionForm
              type="purchase"
              allowCreateTypeUnit
              hideUsdCheckbox={true}
              defaultValues={{
                unitTypeId: unit.unit_type_id ?? '',
                qty: unit.qty_total,
                price: unit.price,
                bbnPrice: unit.bbn_price,
                expeditionFee: unit.expedition_fee,
                documentTemplateId: purchase?.documentTemplateId ?? null,
                otherFee: unit.other_fee,
                price_discount: Number(unit.price_discount ?? 0) || 0,
                price_usd_discount: Number((unit as any).price_discount_usd ?? unit.price_usd_discount ?? 0) || 0,
                priceUsd: unit.price_usd,
                pricePerUnitUsd: unit.price_per_unit_usd,
                unit_transaction_usd_costs: (unit as any).unit_transaction_usd_costs || (unit as any).usd_costs || [],
                usd_costs: (unit as any).unit_transaction_usd_costs || (unit as any).usd_costs || [],
                is_usd_transaction: isUsd,
                usd_cost_freight_total: (unit as any).usd_cost_freight_total,
                usd_cost_box_packing_total: (unit as any).usd_cost_box_packing_total,
                usd_cost_admin_cost_total: (unit as any).usd_cost_admin_cost_total,
                usd_cost_ckd_processing_cost_total: (unit as any).usd_cost_ckd_processing_cost_total,
                usd_cost_bill_of_lading_switch_cost_total: (unit as any).usd_cost_bill_of_lading_switch_cost_total,
                usd_cost_customs_clearance_cost_total: (unit as any).usd_cost_customs_clearance_cost_total,
                usd_cost_other_total: (unit as any).usd_cost_other_total,
                dppTaxVersionId: unit.dpp_tax_id != null ? String(unit.dpp_tax_id) : undefined,
                ppnTaxVersionId: unit.ppn_tax_id != null ? String(unit.ppn_tax_id) : undefined,
              }}
              onSubmit={handleSubmit}
              onCancel={() => router.back()}
              loading={updateUnitMutation.isPending}
              excludedTypeUnitIds={excludedTypeUnitIds}
            />
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
