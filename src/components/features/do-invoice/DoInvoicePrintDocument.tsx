import * as React from 'react';
import type { DoInvoice, DoInvoiceOrderListInformation } from '@/@types/do-invoice.types';
import type { DocumentTemplate } from '@/@types/document-template.types';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { getObjectStorageUrl } from '@/components/ui/storage-image';
import { formatDate } from '@/lib/utils/format';
import { getLocalizedContent } from '@/services/document-template.service';

const htmlToPlainText = (value?: string | Record<string, string> | null) => {
  const content = typeof value === 'object' && value !== null ? getLocalizedContent(value, 'id') : (value ?? '');
  return content
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .trim();
};

interface PrintRow {
  key: string;
  orderListCode: string;
  date: string;
  doCodes: string;
  routeText: string;
  vehicleDriverText: string;
  loadText: string;
  billInvoice: number;
  ppnAmount: number;
  totalAmount: number;
}

interface DoInvoicePrintDocumentProps {
  invoice: DoInvoice;
  orderListInfo?: DoInvoiceOrderListInformation | null;
  template: DocumentTemplate | null;
  fallbackBackground: string;
  companyName: string;
  printedAt: Date;
}

const ROWS_PER_PRINT_PAGE = 14;

export function DoInvoicePrintDocument({
  invoice,
  orderListInfo,
  template,
  fallbackBackground,
  companyName,
  printedAt,
}: DoInvoicePrintDocumentProps) {
  const allRows = React.useMemo<PrintRow[]>(() => {
    if (orderListInfo?.orderLists?.length) {
      return orderListInfo.orderLists.map((ol) => {
        const routes = ol.tarifs
          .map((t) => [t.loadingIn, t.loadingOut, t.deliveryDestination].filter(Boolean).join(' ➔ '))
          .filter(Boolean);
        const vehicleDrivers = ol.tarifs
          .map((t) => [t.vehicle?.registrationNumber, t.driver?.name].filter(Boolean).join(' / '))
          .filter(Boolean);
        const doCodes = ol.tarifs
          .flatMap((t) => t.expeditions.map((e) => e.noSuratDo || e.code).filter(Boolean))
          .filter(Boolean);
        const loadItems = ol.tarifs
          .flatMap((t) => {
            const expLoads = t.expeditions.flatMap((e) => e.loadItems);
            return expLoads.length ? expLoads : t.loadItems;
          })
          .map((li) => `${li.loadContent}${li.qty ? ` (${li.qty})` : ''}`);

        return {
          key: `ol-${ol.id}`,
          orderListCode: ol.code,
          date: orderListInfo.invoice.date || invoice.date,
          doCodes: doCodes.length ? Array.from(new Set(doCodes)).join(', ') : '-',
          routeText: routes.length ? routes.join('; ') : '-',
          vehicleDriverText: vehicleDrivers.length ? vehicleDrivers.join('; ') : '-',
          loadText: loadItems.length ? loadItems.join(', ') : '-',
          billInvoice: ol.billInvoice,
          ppnAmount: ol.ppnAmount,
          totalAmount: ol.totalAmount,
        };
      });
    }

    if (invoice.expeditions.length) {
      return invoice.expeditions.map((exp, idx) => ({
        key: `exp-${exp.id ?? idx}`,
        orderListCode: exp.orderList?.code || invoice.orderList?.code || '-',
        date: exp.date || invoice.date,
        doCodes: exp.noSuratDo || exp.code || '-',
        routeText: exp.destination || '-',
        vehicleDriverText: `${exp.driver?.name || '-'} / ${exp.vehicle?.registrationNumber || '-'}`,
        loadText: exp.description || '-',
        billInvoice: exp.invoiceExpedition || 0,
        ppnAmount: exp.ppn || 0,
        totalAmount: exp.totalAmount || 0,
      }));
    }

    return [
      {
        key: 'empty',
        orderListCode: invoice.orderList?.code || '-',
        date: invoice.date,
        doCodes: '-',
        routeText: '-',
        vehicleDriverText: '-',
        loadText: '-',
        billInvoice: invoice.nominal || 0,
        ppnAmount: 0,
        totalAmount: invoice.nominal || 0,
      },
    ];
  }, [invoice, orderListInfo]);

  const pages = React.useMemo(() => {
    return Array.from({ length: Math.ceil(allRows.length / ROWS_PER_PRINT_PAGE) }, (_, index) =>
      allRows.slice(index * ROWS_PER_PRINT_PAGE, (index + 1) * ROWS_PER_PRINT_PAGE),
    );
  }, [allRows]);

  if (!template) return null;

  const backgroundUrl = template.documentTemplate ? getObjectStorageUrl(template.documentTemplate) : fallbackBackground;
  const signatureUrl = getObjectStorageUrl(template.personSignature);
  const tableColor = /^#[0-9a-f]{6}$/i.test(template.tableColor) ? template.tableColor : '#1f4163';
  const headerInformation = htmlToPlainText(template.headerInformation);
  const footerInformation = htmlToPlainText(template.footerInformation);

  const invHeader = orderListInfo?.invoice;
  const customer = orderListInfo?.customer ?? invoice.customer ?? invoice.orderLists?.[0]?.customer ?? invoice.orderList?.customer;
  const summary = orderListInfo?.summary;

  const orderListCodes =
    orderListInfo?.orderLists?.map((ol) => ol.code).join(', ') ||
    (invoice.orderLists?.length ? invoice.orderLists.map((ol) => ol.code).join(', ') : invoice.orderList?.code) ||
    '-';

  const totalOrderListAmount = summary?.totalOrderListAmount ?? allRows.reduce((s, r) => s + r.billInvoice, 0);
  const otherFee = summary?.otherFee ?? Number(invoice.otherFee ?? 0);
  const additionalFee = summary?.additionalFee ?? Number(invoice.additionalFee ?? 0);
  const totalDppAmount = summary?.totalDppAmount ?? (totalOrderListAmount + otherFee + additionalFee);
  const ppnRate = summary?.ppnRate ?? 1.1;
  const totalPpnAmount = summary?.totalPpnAmount ?? allRows.reduce((s, r) => s + r.ppnAmount, 0);
  const grandTotal = summary?.totalFinalInvoiceAmount ?? Number(invoice.nominal || invoice.billing?.grandTotal || 0);
  const paidNominal = summary?.paidNominal ?? Number(invoice.billing?.totalPaid ?? invoice.paidNominal ?? 0);
  const remainingPayment = summary?.remainingPayment ?? Number(invoice.billing?.remainingPayment ?? invoice.billingRemainingNominal ?? 0);

  return (
    <div className="accounting-print-root do-invoice-print-root" aria-hidden="true">
      {pages.map((rows, pageIndex) => {
        const isLastPage = pageIndex === pages.length - 1;
        return (
          <section key={pageIndex} className="print-letter-page accounting-print-area do-invoice-print-area" aria-label={`Halaman ${pageIndex + 1}`}>
            {backgroundUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={backgroundUrl} alt="" className="print-letterhead" />
            ) : null}
            <div className="accounting-print-content do-invoice-print-content">
              <header className="border-b-2 pb-2 text-slate-950" style={{ borderColor: tableColor }}>
                <div className="flex items-start justify-between gap-5">
                  <div>
                    <p className="text-[7pt] font-semibold uppercase tracking-[0.16em] text-slate-500">Dokumen Tagihan</p>
                    <h1 className="mt-0.5 text-[13pt] font-bold uppercase tracking-[0.08em]">DO Invoice</h1>
                    <p className="text-[8pt] font-semibold uppercase text-slate-700">{companyName}</p>
                  </div>
                  <dl className="grid min-w-[68mm] grid-cols-[22mm_1fr] gap-x-2 gap-y-0.5 text-[7pt]">
                    <dt className="text-slate-500">Nomor</dt>
                    <dd>: {invHeader?.code || invoice.code}</dd>
                    <dt className="text-slate-500">Tanggal</dt>
                    <dd>: {formatDate(invHeader?.date || invoice.date)}</dd>
                    <dt className="text-slate-500">Dicetak</dt>
                    <dd>: {formatDate(printedAt.toISOString())}</dd>
                  </dl>
                </div>
                {headerInformation ? <p className="mt-2 whitespace-pre-line text-[7pt] leading-snug text-slate-600">{headerInformation}</p> : null}
              </header>

              <div className="mt-3 grid grid-cols-2 gap-4 text-[7.5pt]">
                <div>
                  <p className="text-slate-500">Kepada Yth.</p>
                  <p className="font-semibold text-slate-900">{customer?.name || '-'}</p>
                  {customer?.address ? <p className="text-slate-700">{customer.address}</p> : null}
                  {customer?.phone ? <p className="text-slate-600">Telp: {customer.phone}</p> : null}
                  {customer?.picName || customer?.pic ? <p className="text-slate-600">PIC: {customer.picName || customer.pic}</p> : null}
                </div>
                <div className="space-y-0.5">
                  <p><span className="text-slate-500">Perihal:</span> {invHeader?.subject || invoice.subject || '-'}</p>
                  <p><span className="text-slate-500">Order List:</span> {orderListCodes}</p>
                  <p><span className="text-slate-500">Status:</span> {(invHeader?.isPaid ?? invoice.isPaid) ? 'Lunas' : 'Belum Lunas'}</p>
                </div>
              </div>

              {(invHeader?.letterContent || invoice.letterContent) ? (
                <p className="mt-3 whitespace-pre-line text-[7.5pt] leading-relaxed">
                  {htmlToPlainText(invHeader?.letterContent || invoice.letterContent)}
                </p>
              ) : null}

              <div className="mt-3 overflow-hidden border border-slate-400">
                <table className="w-full table-fixed border-collapse text-[6.5pt] leading-tight text-slate-900">
                  <colgroup>
                    <col className="w-[5%]" />
                    <col className="w-[14%]" />
                    <col className="w-[14%]" />
                    <col className="w-[21%]" />
                    <col className="w-[16%]" />
                    <col className="w-[10%]" />
                    <col className="w-[9%]" />
                    <col className="w-[11%]" />
                  </colgroup>
                  <thead>
                    <tr className="text-white" style={{ backgroundColor: tableColor }}>
                      <th className="border border-white/30 p-1.5">No</th>
                      <th className="border border-white/30 p-1.5">Order List</th>
                      <th className="border border-white/30 p-1.5">No. DO</th>
                      <th className="border border-white/30 p-1.5">Rute / Tujuan</th>
                      <th className="border border-white/30 p-1.5">Muatan / Armada</th>
                      <th className="border border-white/30 p-1.5 text-right">Tagihan</th>
                      <th className="border border-white/30 p-1.5 text-right">PPN ({ppnRate}%)</th>
                      <th className="border border-white/30 p-1.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, index) => (
                      <tr key={row.key} className={index % 2 ? 'bg-slate-50/80' : 'bg-white'}>
                        <td className="border border-slate-300 p-1.5 text-center">{pageIndex * ROWS_PER_PRINT_PAGE + index + 1}</td>
                        <td className="border border-slate-300 p-1.5 font-medium">{row.orderListCode}</td>
                        <td className="border border-slate-300 p-1.5">{row.doCodes}</td>
                        <td className="border border-slate-300 p-1.5">{row.routeText}</td>
                        <td className="border border-slate-300 p-1.5">
                          <div>{row.loadText}</div>
                          {row.vehicleDriverText !== '-' ? (
                            <div className="text-[6pt] text-slate-500">{row.vehicleDriverText}</div>
                          ) : null}
                        </td>
                        <td className="border border-slate-300 p-1.5 text-right tabular-nums">{currenciesFormat('idr', row.billInvoice)}</td>
                        <td className="border border-slate-300 p-1.5 text-right tabular-nums">{currenciesFormat('idr', row.ppnAmount)}</td>
                        <td className="border border-slate-300 p-1.5 text-right tabular-nums font-medium">{currenciesFormat('idr', row.totalAmount)}</td>
                      </tr>
                    ))}
                    {isLastPage ? (
                      <>
                        <tr>
                          <td colSpan={7} className="border border-slate-400 p-1.5 text-right">Total Order List</td>
                          <td className="border border-slate-400 p-1.5 text-right tabular-nums">{currenciesFormat('idr', totalOrderListAmount)}</td>
                        </tr>
                        <tr>
                          <td colSpan={7} className="border border-slate-400 p-1.5 text-right">Biaya Lain</td>
                          <td className="border border-slate-400 p-1.5 text-right tabular-nums">{currenciesFormat('idr', otherFee)}</td>
                        </tr>
                        <tr>
                          <td colSpan={7} className="border border-slate-400 p-1.5 text-right">Biaya Tambahan</td>
                          <td className="border border-slate-400 p-1.5 text-right tabular-nums">{currenciesFormat('idr', additionalFee)}</td>
                        </tr>
                        <tr>
                          <td colSpan={7} className="border border-slate-400 p-1.5 text-right font-medium">Total DPP</td>
                          <td className="border border-slate-400 p-1.5 text-right tabular-nums font-medium">{currenciesFormat('idr', totalDppAmount)}</td>
                        </tr>
                        <tr>
                          <td colSpan={7} className="border border-slate-400 p-1.5 text-right">Total PPN ({ppnRate}%)</td>
                          <td className="border border-slate-400 p-1.5 text-right tabular-nums">{currenciesFormat('idr', totalPpnAmount)}</td>
                        </tr>
                        <tr className="font-bold" style={{ backgroundColor: `${tableColor}14` }}>
                          <td colSpan={7} className="border border-slate-400 p-2 text-right uppercase">Grand Total</td>
                          <td className="border border-slate-400 p-2 text-right tabular-nums">{currenciesFormat('idr', grandTotal)}</td>
                        </tr>
                        <tr>
                          <td colSpan={7} className="border border-slate-400 p-1.5 text-right">Sudah Dibayar</td>
                          <td className="border border-slate-400 p-1.5 text-right tabular-nums">{currenciesFormat('idr', paidNominal)}</td>
                        </tr>
                        <tr className="font-semibold">
                          <td colSpan={7} className="border border-slate-400 p-1.5 text-right">Sisa Tagihan</td>
                          <td className="border border-slate-400 p-1.5 text-right tabular-nums">{currenciesFormat('idr', remainingPayment)}</td>
                        </tr>
                      </>
                    ) : null}
                  </tbody>
                </table>
              </div>

              <footer className="mt-auto pt-3 text-[7pt] text-slate-600">
                {isLastPage ? (
                  <div className="mb-[24mm] flex items-end justify-between gap-8">
                    <p className="max-w-[115mm] whitespace-pre-line leading-snug">{footerInformation}</p>
                    <div className="min-w-[45mm] text-center text-slate-800">
                      <p>Mengetahui,</p>
                      <div className="flex h-[16mm] items-center justify-center">
                        {signatureUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={signatureUrl} alt="" className="max-h-[16mm] max-w-[38mm] object-contain" />
                        ) : null}
                      </div>
                      <p className="border-t border-slate-700 pt-1 font-semibold">{template.personSigner || '-'}</p>
                    </div>
                  </div>
                ) : null}
                <div className="flex items-center justify-between border-t border-slate-300 pt-1.5 text-[6.5pt]">
                  <span>{invHeader?.code || invoice.code}</span>
                  <span>Halaman {pageIndex + 1} dari {pages.length}</span>
                </div>
              </footer>
            </div>
          </section>
        );
      })}
    </div>
  );
}
