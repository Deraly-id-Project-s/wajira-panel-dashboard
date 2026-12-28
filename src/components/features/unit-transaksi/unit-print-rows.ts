import type { ReportArchiveColumn } from '@/lib/report-archive';

export interface UnitPrintSourceItem {
  id?: string | number;
  unit_type_name?: string;
  color?: string;
  qty?: number;
  price?: number;
  price_usd?: number;
  price_per_unit_usd?: number;
}

export interface MergedUnitPrintRow {
  id: string;
  unit_type_name: string;
  qty: number;
  color: string;
  price: number;
  total: number;
  price_usd: number;
  total_usd: number;
}

/**
 * Merge unit transaction item details by unit type and color for print and document archive tables.
 */
export function mergeUnitPrintRows(items: UnitPrintSourceItem[] = []): MergedUnitPrintRow[] {
  const grouped = new Map<string, MergedUnitPrintRow>();

  items.forEach((item, index) => {
    const unitTypeName = String(item.unit_type_name || '-').trim() || '-';
    const color = String(item.color || '-').trim() || '-';
    const key = `${unitTypeName.toLowerCase()}::${color.toLowerCase()}`;
    const itemQty = Number(item.qty ?? 1) > 0 ? Number(item.qty ?? 1) : 1;
    const unitPrice = Number(item.price ?? 0);
    const unitPriceUsd = Number(item.price_per_unit_usd ?? item.price_usd ?? 0);

    const existing = grouped.get(key);
    if (existing) {
      existing.qty += itemQty;
      existing.total += unitPrice * itemQty;
      existing.total_usd += unitPriceUsd * itemQty;
      if (existing.price <= 0 && unitPrice > 0) existing.price = unitPrice;
      if (existing.price_usd <= 0 && unitPriceUsd > 0) existing.price_usd = unitPriceUsd;
    } else {
      grouped.set(key, {
        id: `${key}-${index}`,
        unit_type_name: unitTypeName,
        qty: itemQty,
        color,
        price: unitPrice,
        total: unitPrice * itemQty,
        price_usd: unitPriceUsd,
        total_usd: unitPriceUsd * itemQty,
      });
    }
  });

  return Array.from(grouped.values());
}

export function getUnitPrintArchiveColumns(isUsdTransaction: boolean): ReportArchiveColumn[] {
  return [
    { key: 'unit_type_name', label: 'Type Unit', width: 28 },
    { key: 'qty', label: 'QTY', align: 'center', format: 'number', width: 10 },
    { key: 'color', label: 'Warna', width: 18 },
    {
      key: 'price',
      label: isUsdTransaction ? 'Harga (USD)' : 'Harga',
      align: 'right',
      format: isUsdTransaction ? 'number' : 'currency',
      width: 22,
    },
    {
      key: 'total',
      label: isUsdTransaction ? 'Jumlah (USD)' : 'Jumlah',
      align: 'right',
      format: isUsdTransaction ? 'number' : 'currency',
      width: 22,
    },
  ];
}
