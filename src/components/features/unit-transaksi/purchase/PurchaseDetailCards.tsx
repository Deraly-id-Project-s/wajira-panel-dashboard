import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { UnitTransactionDetail, UnitTransactionItem } from '@/@types/unit-transaction.types';
import { Calendar, User, FileText, DollarSign, CreditCard } from 'lucide-react';
import {
  getUsdTransactionSummary,
  getIdrTransactionSummary,
  isUnitUsdTransaction,
} from '@/utils/payment-helpers';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { CopyBox } from '@/components/ui/copy-box';
import { useRouter } from 'next/router';
import { ReferenceLink } from '@/components/ui/reference-link';
import { cn } from '@/lib/utils';
import { BillingTotalLockControl, type BillingTotalLockControlProps } from '@/components/features/unit-transaksi/BillingTotalLockControl';
import { DetailSummaryRow } from '@/components/features/unit-transaksi/DetailSummaryRow';

interface Props {
  data: UnitTransactionDetail;
  billingHistories?: any[];
  unitItems?: UnitTransactionItem[];
  unitItem?: UnitTransactionItem | any;
  unitType?: { code?: string; name?: string; [key: string]: any } | null;
  stockQty?: number;
  hideBilling?: boolean;
  billingLock?: Omit<BillingTotalLockControlProps, 'compact' | 'isUsdTransaction'>;
}

export function PurchaseDetailCards({ data, billingHistories = [], unitItems, unitItem, unitType, stockQty, hideBilling = false, billingLock }: Props) {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';

  const items: any[] = (unitItems && unitItems.length > 0)
    ? unitItems
    : (unitItem ? [unitItem] : (data.unit_transaction_items ?? []));

  const usdSummary = getUsdTransactionSummary(data, items, billingHistories);
  const idrSummary = getIdrTransactionSummary(data, items, billingHistories);

  const isUsdTransaction = isUnitUsdTransaction(data);
  const isTotalLocked = Boolean(
    billingLock?.isTotalLocked ??
    data?.billing_summary?.is_total_locked ??
    data?.unit_transaction_billing?.is_total_locked,
  );

  const activeUnitType = unitType ?? unitItem?.unit_type ?? (items.length === 1 ? items[0]?.unit_type : undefined);
  const activeUnitTypeCode = activeUnitType?.code ?? unitItem?.unit_type_code ?? (items.length === 1 ? items[0]?.unit_type_code : undefined);
  const activeUnitTypeName = activeUnitType?.name ?? unitItem?.unit_type_name ?? (items.length === 1 ? items[0]?.unit_type_name : undefined);
  const activeStockQty = stockQty ?? unitItem?.qty_total ?? (items.length === 1 ? items[0]?.qty_total : undefined);

  const gridColsClass = hideBilling ? "lg:grid-cols-2" : "lg:grid-cols-3";

  return (
    <div className={cn(
      "grid gap-4 grid-cols-1 sm:grid-cols-2",
      gridColsClass
    )}>
      {/* Card 1: Informasi Invoice */}
      <Card className="rounded-md border border-slate-200 shadow-sm h-full">
        <CardContent className="p-5 flex flex-col h-full gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-md bg-blue-50">
              <FileText className="h-5 w-5 text-blue-500" />
            </div>
            <h3 className="text-sm font-semibold text-slate-700">Informasi Invoice</h3>
          </div>

          <div className="space-y-3 text-xs text-slate-500">
            <div className="space-y-1">
              <p>Nomor Invoice</p>
              <p className="text-sm font-semibold text-slate-900">
                <CopyBox text={data.code} />
              </p>
            </div>
            <div className="space-y-1">
              <p>Tanggal</p>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Calendar className="h-4 w-4 text-slate-500" />
                {data.created_at ? new Date(data.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '-'}
              </div>
            </div>
            <div className="space-y-1">
              <p>{data.type === 'sales' ? 'Customer' : 'Supplier'}</p>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <User className="h-4 w-4 text-slate-500" />
                <span className="uppercase">
                  <ReferenceLink href={`/dashboard/${slug}/master/${data.type === 'sales' ? 'customer' : 'supplier'}?search=${data?.person?.name}`}>
                    {data?.person?.name ?? '-'}
                  </ReferenceLink>
                </span>
              </div>
            </div>
            {activeUnitTypeCode && (
              <div className="space-y-1">
                <p>Kode Unit Tipe</p>
                <p className="text-sm font-semibold text-slate-900">
                  <CopyBox text={activeUnitTypeCode} />
                </p>
              </div>
            )}
            {activeUnitTypeName && (
              <div className="space-y-1">
                <p>Nama Unit Tipe</p>
                <p className="text-sm font-semibold text-slate-900">
                  {activeUnitTypeName}
                </p>
              </div>
            )}
            {activeStockQty !== undefined && activeStockQty !== null && (
              <div className="space-y-1">
                <p>Jumlah Stok</p>
                <p className="text-sm font-semibold text-slate-900">
                  {activeStockQty} Unit
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Card 2: Detail Pembelian (IDR) */}
      {!isUsdTransaction && (
        <Card className="rounded-md border border-slate-200 shadow-sm h-full">
          <CardContent className="p-5 flex flex-col h-full gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-md bg-emerald-50">
                <DollarSign className="h-5 w-5 text-emerald-500" />
              </div>
              <h3 className="text-sm font-semibold text-slate-700">Detail Pembelian (IDR)</h3>
            </div>

            <div className="space-y-3 text-xs text-slate-500">
              <DetailSummaryRow
                label="Total DPP"
                value={currenciesFormat('idr', idrSummary.totalDpp)}
                tooltip="Berisi nominal total Dasar Pengenaan Pajak (DPP) pada faktur transaksi yang dihitung dari seluruh unit item yang ditambahkan pada transaksi ini."
              />
              <DetailSummaryRow
                label="Total PPN"
                value={currenciesFormat('idr', idrSummary.totalPpn)}
                tooltip="Berisi nominal total Pajak Pertambahan Nilai (PPN) pada faktur transaksi yang mengacu pada total DPP."
              />
              <div className="border-t border-slate-100 my-1"></div>
              <DetailSummaryRow
                label="Total HPP"
                value={currenciesFormat('idr', idrSummary.totalHpp)}
                labelClassName="font-bold text-sm text-slate-900"
                valueClassName="font-bold text-slate-900"
                tooltip="Berisi nominal total Harga Pokok Pembelian (HPP) pada faktur transaksi yang mengacu pada total DPP."
              />
              <DetailSummaryRow
                label="Diskon (IDR)"
                value={currenciesFormat('idr', idrSummary.totalDiscountIdr)}
                tooltip="Berisi nominal potongan harga (diskon) pada transaksi yang mengacu pada total DPP."
              />
              <DetailSummaryRow
                label="Total Lainnya"
                value={currenciesFormat('idr', idrSummary.totalBiaya)}
                tooltip="Berisi total biaya tambahan yang ditambahkan pada masing-masing unit, seperti biaya BBN, biaya ekspedisi, dan biaya lainnya."
              />
              <div className="border-t border-slate-100 my-1"></div>
              <DetailSummaryRow
                label="TOTAL PEMBELIAN"
                value={currenciesFormat('idr', idrSummary.brutoTotalIdr)}
                labelClassName="font-bold uppercase text-sm text-slate-900"
                valueClassName="font-bold text-slate-900"
                tooltip="Berisi informasi total nilai pembelian dari seluruh unit item pada transaksi ini."
              />
              <DetailSummaryRow
                label="TOTAL PEMBELIAN SETELAH DISKON"
                value={currenciesFormat('idr', idrSummary.grandTotalIdr)}
                labelClassName="font-bold uppercase text-sm text-slate-900"
                valueClassName="font-bold text-emerald-700"
                tooltip="Berisi informasi total nilai pembelian dari seluruh unit item yang telah dikurangi diskon."
              />
              {isTotalLocked ? (
                <DetailSummaryRow
                  label="Sisa Nominal"
                  value={currenciesFormat('idr', idrSummary.sisaNominalIdr)}
                  className="text-amber-800 bg-amber-50/50 px-2 py-1 rounded border border-amber-200/60 font-medium"
                  valueClassName="text-xs font-semibold text-amber-800"
                  tooltip="Merupakan sisa nominal tagihan yang dikunci (grand total billing dikurangi total pembayaran yang telah tercatat)."
                />
              ) : null}
              {!hideBilling && billingLock ? (
                <BillingTotalLockControl
                  {...billingLock}
                  compact
                  isUsdTransaction={false}
                />
              ) : null}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Card 3: Detail Pembelian (USD) */}
      {isUsdTransaction && (
        <Card className="rounded-md border border-slate-200 shadow-sm h-full">
          <CardContent className="p-5 flex flex-col h-full gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-md bg-amber-50">
                <DollarSign className="h-5 w-5 text-amber-600" />
              </div>
              <h3 className="text-sm font-semibold text-slate-700">Detail Pembelian (USD)</h3>
            </div>

            <div className="space-y-2.5 text-xs text-slate-500">
              {usdSummary.baseUsd > 0 && (
                <div className="flex items-center justify-between">
                  <span>Subtotal Harga Unit (USD)</span>
                  <span className="text-sm font-semibold text-slate-900">{currenciesFormat('usd', usdSummary.baseUsd)}</span>
                </div>
              )}
              {usdSummary.costs.freight > 0 && (
                <div className="flex items-center justify-between">
                  <span>Biaya Freight (Pengiriman)</span>
                  <span className="text-sm font-semibold text-slate-900">{currenciesFormat('usd', usdSummary.costs.freight)}</span>
                </div>
              )}
              {usdSummary.costs.boxPacking > 0 && (
                <div className="flex items-center justify-between">
                  <span>Biaya Box Packing (Peti)</span>
                  <span className="text-sm font-semibold text-slate-900">{currenciesFormat('usd', usdSummary.costs.boxPacking)}</span>
                </div>
              )}
              {usdSummary.costs.admin > 0 && (
                <div className="flex items-center justify-between">
                  <span>Biaya Administrasi</span>
                  <span className="text-sm font-semibold text-slate-900">{currenciesFormat('usd', usdSummary.costs.admin)}</span>
                </div>
              )}
              {usdSummary.costs.ckd > 0 && (
                <div className="flex items-center justify-between">
                  <span>Biaya Pemrosesan CKD</span>
                  <span className="text-sm font-semibold text-slate-900">{currenciesFormat('usd', usdSummary.costs.ckd)}</span>
                </div>
              )}
              {usdSummary.costs.blSwitch > 0 && (
                <div className="flex items-center justify-between">
                  <span>Biaya Switch B/L</span>
                  <span className="text-sm font-semibold text-slate-900">{currenciesFormat('usd', usdSummary.costs.blSwitch)}</span>
                </div>
              )}
              {usdSummary.costs.customs > 0 && (
                <div className="flex items-center justify-between">
                  <span>Biaya Bea Cukai</span>
                  <span className="text-sm font-semibold text-slate-900">{currenciesFormat('usd', usdSummary.costs.customs)}</span>
                </div>
              )}
              {usdSummary.costs.other > 0 && (
                <div className="flex items-center justify-between">
                  <span>Biaya USD Lainnya</span>
                  <span className="text-sm font-semibold text-slate-900">{currenciesFormat('usd', usdSummary.costs.other)}</span>
                </div>
              )}
              {usdSummary.totalUsdCost > 0 && (
                <>
                  <div className="border-t border-slate-100 my-1"></div>
                  <div className="flex items-center justify-between text-slate-900">
                    <span className="font-bold text-sm">Total Biaya Tambahan USD</span>
                    <span className="text-sm font-bold text-amber-700">{currenciesFormat('usd', usdSummary.totalUsdCost)}</span>
                  </div>
                </>
              )}
              {usdSummary.brutoTotalUsd > 0 && (
                <>
                  <div className="border-t border-slate-100 my-1"></div>
                  <div className="flex items-center justify-between text-slate-900">
                    <span className="font-bold text-sm">Total Bruto (Kotor)</span>
                    <span className="text-sm font-bold text-slate-900">{currenciesFormat('usd', usdSummary.brutoTotalUsd)}</span>
                  </div>
                </>
              )}
              <DetailSummaryRow
                label="Diskon (USD)"
                value={currenciesFormat('usd', usdSummary.totalDiscountUsd)}
                tooltip="Berisi nominal potongan harga (diskon) dalam mata uang USD pada transaksi ini."
              />
              {usdSummary.grandTotalUsd > 0 && (
                <>
                  <div className="border-t border-slate-100 my-1"></div>
                  <DetailSummaryRow
                    label="GRAND TOTAL (USD)"
                    value={currenciesFormat('usd', usdSummary.grandTotalUsd)}
                    labelClassName="font-bold uppercase text-sm text-slate-900"
                    valueClassName="font-bold text-emerald-700"
                    tooltip="Berisi total nilai pembelian dalam mata uang USD setelah dikurangi diskon dan ditambah biaya tambahan."
                    className="pt-0.5"
                  />
                </>
              )}
              {isTotalLocked ? (
                <DetailSummaryRow
                  label="Sisa Nominal (USD)"
                  value={currenciesFormat('usd', usdSummary.sisaNominalUsd)}
                  className="text-amber-800 bg-amber-50/50 px-2 py-1 rounded border border-amber-200/60 font-medium"
                  valueClassName="text-xs font-semibold text-amber-800"
                  tooltip="Merupakan sisa nominal tagihan USD yang dikunci (grand total billing dikurangi total pembayaran yang telah tercatat)."
                />
              ) : null}
              {!hideBilling && billingLock ? (
                <BillingTotalLockControl
                  {...billingLock}
                  compact
                  isUsdTransaction={true}
                />
              ) : null}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Card 4: Riwayat Pembayaran */}
      {!hideBilling && (
      <Card className="rounded-md border border-slate-200 shadow-sm h-full">
        <CardContent className="p-5 flex flex-col h-full gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-md bg-purple-50">
              <CreditCard className="h-5 w-5 text-purple-500" />
            </div>
            <h3 className="text-sm font-semibold text-slate-700">Riwayat Pembayaran</h3>
          </div>

          <div className="space-y-3 text-xs text-slate-500">
            {isUsdTransaction ? (
              <>
                <DetailSummaryRow
                  label="Debet Bank USD"
                  value={currenciesFormat('usd', usdSummary.totalPaidUsd)}
                  tooltip="Berisi informasi nominal yang telah dibayarkan melalui kas Bank USD."
                />
                <DetailSummaryRow
                  label="Sisa Bayar USD"
                  value={currenciesFormat('usd', usdSummary.sisaBayarUsd)}
                  className="text-slate-700 bg-slate-50 px-2 py-1 rounded border border-slate-200/80 font-medium"
                  valueClassName="text-xs font-semibold text-slate-900"
                  tooltip="Merupakan nominal selisih antara pembayaran dengan nominal terbaru unit item, dengan perhitungan nominal grand total dikurangi total pembayaran."
                />
              </>
            ) : (
              <>
                <DetailSummaryRow
                  label="Debet Bank IDR"
                  value={currenciesFormat('idr', idrSummary.debetBankIdr)}
                  tooltip="Berisi informasi nominal terbayar melalui kas Bank IDR."
                />
                <DetailSummaryRow
                  label="Debet Cash IDR"
                  value={currenciesFormat('idr', idrSummary.debetCashIdr)}
                  tooltip="Berisi informasi nominal terbayar melalui kas tunai (Cash IDR)."
                />
                <DetailSummaryRow
                  label="Sisa Bayar IDR"
                  value={currenciesFormat('idr', idrSummary.sisaBayarIdr)}
                  className="text-slate-700 bg-slate-50 px-2 py-1 rounded border border-slate-200/80 font-medium"
                  valueClassName="text-xs font-semibold text-slate-900"
                  tooltip="Merupakan nominal selisih antara pembayaran dengan nominal terbaru unit item, dengan perhitungan nominal grand total dikurangi total pembayaran."
                />
              </>
            )}
          </div>
        </CardContent>
      </Card>
      )}
    </div>
  );
}
