import { useMemo } from 'react';

import type { CashLiabilityItem, CashLiabilityTransactionType } from '@/@types/cash-liability.types';
import type { DocumentTemplate } from '@/@types/document-template.types';
import { getLiabilityCategoryMeta } from '@/components/features/cash-liability/liability-category.utils';
import { getLiabilityPersonDisplay, getLiabilityUserColumnLabel } from '@/components/features/cash-liability/liability-report.utils';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { getObjectStorageUrl } from '@/components/ui/storage-image';
import { getLocalizedContent } from '@/services/document-template.service';

const ROWS_PER_PRINT_PAGE = 22;

const formatCompactDate = (value: string | Date | null | undefined) => {
  if (!value) return '-';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '-';

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
};

// Template rich text is intentionally converted to plain text so React escapes the output safely.
const htmlToPlainText = (value?: string | Record<string, string> | null) => {
  const content = typeof value === 'object' && value !== null ? getLocalizedContent(value, 'id') : (value ?? '');
  return content
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#(?:39|x27);/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

interface LaporanHutangPiutangPrintDocumentProps {
  reportTitle: string;
  transactionType?: CashLiabilityTransactionType;
  data: CashLiabilityItem[];
  template: DocumentTemplate | null;
  fallbackBackground?: string;
  companyName: string;
  periodLabel: string;
  reportPage: number;
  reportTotal: number;
  printedAt: Date;
}

export function LaporanHutangPiutangPrintDocument({
  reportTitle,
  transactionType = 'payable',
  data,
  template,
  fallbackBackground,
  companyName,
  periodLabel,
  reportPage,
  reportTotal,
  printedAt,
}: LaporanHutangPiutangPrintDocumentProps) {
  const pages = useMemo(() => {
    if (data.length === 0) return [[]];
    return Array.from({ length: Math.ceil(data.length / ROWS_PER_PRINT_PAGE) }, (_, index) =>
      data.slice(index * ROWS_PER_PRINT_PAGE, (index + 1) * ROWS_PER_PRINT_PAGE),
    );
  }, [data]);

  const totals = useMemo(
    () =>
      data.reduce(
        (acc, item) => {
          const isUsd = Boolean(item.cash_flow?.is_usd_transaction);
          if (isUsd) {
            acc.principalUsd += Number(item.principal_amount) || 0;
            acc.paidUsd += Number(item.total_paid) || 0;
            acc.remainingUsd += Number(item.remaining_amount) || 0;
          } else {
            acc.principalIdr += Number(item.principal_amount) || 0;
            acc.paidIdr += Number(item.total_paid) || 0;
            acc.remainingIdr += Number(item.remaining_amount) || 0;
          }
          return acc;
        },
        {
          principalIdr: 0,
          paidIdr: 0,
          remainingIdr: 0,
          principalUsd: 0,
          paidUsd: 0,
          remainingUsd: 0,
        },
      ),
    [data],
  );

  if (!template) return null;

  const backgroundUrl = template.documentTemplate
    ? getObjectStorageUrl(template.documentTemplate)
    : fallbackBackground;
  const signatureUrl = getObjectStorageUrl(template.personSignature);
  const tableColor = /^#[0-9a-f]{6}$/i.test(template.tableColor) ? template.tableColor : '#1f4163';
  const headerInformation = htmlToPlainText(template.headerInformation);
  const footerInformation = htmlToPlainText(template.footerInformation);

  return (
    <div className="accounting-print-root laporan-jurnal-print-root" aria-hidden="true">
      {pages.map((rows, pageIndex) => {
        const isLastPage = pageIndex === pages.length - 1;

        return (
          <section
            key={pageIndex}
            className="print-letter-page accounting-print-area laporan-jurnal-print-area"
            aria-label={`${reportTitle} halaman ${pageIndex + 1}`}
          >
            {backgroundUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={backgroundUrl} alt="" className="print-letterhead" />
            )}

            <div className="accounting-print-content laporan-jurnal-print-content">
              <header className="border-b-2 pb-2 text-slate-950" style={{ borderColor: tableColor }}>
                <div className="flex items-start justify-between gap-5">
                  <div>
                    <p className="text-[7pt] font-semibold uppercase tracking-[0.16em] text-slate-500">Laporan Keuangan</p>
                    <h1 className="mt-0.5 text-[13pt] font-bold uppercase tracking-[0.08em]">{reportTitle}</h1>
                    <p className="mt-0.5 text-[8pt] font-semibold uppercase text-slate-700">{companyName}</p>
                  </div>
                  <dl className="grid min-w-[60mm] grid-cols-[20mm_1fr] gap-x-2 gap-y-0.5 text-[7pt] leading-tight">
                    <dt className="text-slate-500">Periode</dt>
                    <dd className="font-medium">: {periodLabel}</dd>
                    <dt className="text-slate-500">Dicetak</dt>
                    <dd>: {formatCompactDate(printedAt)}</dd>
                  </dl>
                </div>
                {headerInformation && (
                  <p className="mt-2 max-w-[175mm] whitespace-pre-line text-[7pt] leading-snug text-slate-600">
                    {headerInformation}
                  </p>
                )}
              </header>

              <div className="mt-3 overflow-hidden border border-slate-400">
                <table className="w-full table-fixed border-collapse text-[6pt] leading-tight text-slate-900">
                  <colgroup>
                    <col className="w-[11%]" />
                    <col className="w-[11%]" />
                    <col className="w-[9%]" />
                    <col className="w-[11%]" />
                    <col className="w-[8%]" />
                    <col className="w-[8%]" />
                    <col className="w-[14%]" />
                    <col className="w-[9%]" />
                    <col className="w-[9%]" />
                    <col className="w-[10%]" />
                  </colgroup>
                  <thead>
                    <tr className="text-white" style={{ backgroundColor: tableColor }}>
                      {[
                        'Kode Transaksi',
                        'Kode Kas Harian',
                        getLiabilityUserColumnLabel(transactionType),
                        'Kategori',
                        'Tanggal',
                        'Jatuh Tempo',
                        'Catatan',
                        'Pokok',
                        'Terbayar',
                        transactionType === 'payable' ? 'Sisa / Status' : 'Status',
                      ].map((label, idx) => (
                        <th
                          key={label}
                          className={`border border-white/30 px-1.5 py-1.5 font-semibold uppercase tracking-wide ${
                            idx >= 7 ? 'text-right' : 'text-left'
                          }`}
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="border border-slate-300 px-2 py-8 text-center text-slate-500">
                          Tidak ada data laporan pada filter yang dipilih.
                        </td>
                      </tr>
                    ) : (
                      rows.map((item, rowIndex) => {
                        const currency = item.cash_flow?.is_usd_transaction ? 'usd' : 'idr';
                        const categoryLabel = getLiabilityCategoryMeta(
                          item.liability_category,
                          item.liability_category_label,
                        ).label;
                        const statusLabel = item.is_paid ? 'Lunas' : item.is_overdue ? 'Jatuh Tempo' : 'Belum Lunas';

                        return (
                          <tr key={item.uuid ?? item.id ?? rowIndex} className={rowIndex % 2 === 1 ? 'bg-slate-50/80' : 'bg-white'}>
                            <td className="border border-slate-300 px-1.5 py-1.5 font-mono">{item.code || '-'}</td>
                            <td className="border border-slate-300 px-1.5 py-1.5 font-mono">{item.cash_flow?.code || '-'}</td>
                            <td className="border border-slate-300 px-1.5 py-1.5">{getLiabilityPersonDisplay(item).name}</td>
                            <td className="border border-slate-300 px-1.5 py-1.5">{categoryLabel}</td>
                            <td className="border border-slate-300 px-1.5 py-1.5 tabular-nums">
                              {formatCompactDate(item.date || item.cash_flow?.date)}
                            </td>
                            <td className="border border-slate-300 px-1.5 py-1.5 tabular-nums">
                              {formatCompactDate(item.due_date)}
                            </td>
                            <td className="border border-slate-300 px-1.5 py-1.5">{item.description || item.cash_flow?.note || '-'}</td>
                            <td className="border border-slate-300 px-1.5 py-1.5 text-right tabular-nums">
                              {currenciesFormat(currency, item.principal_amount)}
                            </td>
                            <td className="border border-slate-300 px-1.5 py-1.5 text-right tabular-nums">
                              {currenciesFormat(currency, item.total_paid)}
                            </td>
                            <td className="border border-slate-300 px-1.5 py-1.5 text-right tabular-nums">
                              {transactionType === 'payable' ? (
                                <div>{currenciesFormat(currency, item.remaining_amount)}</div>
                              ) : null}
                              <div className={transactionType === 'payable' ? 'text-[5.5pt] text-slate-600' : 'font-medium text-slate-700'}>
                                {statusLabel}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                    {isLastPage && data.length > 0 && (
                      <tr className="font-bold" style={{ backgroundColor: `${tableColor}14` }}>
                        <td colSpan={7} className="border border-slate-400 px-1.5 py-2 text-right uppercase tracking-wide">
                          Grand Total (IDR)
                        </td>
                        <td className="border border-slate-400 px-1.5 py-2 text-right tabular-nums">
                          {currenciesFormat('idr', totals.principalIdr)}
                        </td>
                        <td className="border border-slate-400 px-1.5 py-2 text-right tabular-nums">
                          {currenciesFormat('idr', totals.paidIdr)}
                        </td>
                        <td className="border border-slate-400 px-1.5 py-2 text-right tabular-nums">
                          {transactionType === 'payable' ? currenciesFormat('idr', totals.remainingIdr) : '-'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <footer className="mt-auto pt-3 text-[7pt] text-slate-600">
                {isLastPage && (
                  <div className="mb-[24mm] flex items-end justify-between gap-8">
                    <p className="max-w-[115mm] whitespace-pre-line leading-snug">{footerInformation}</p>
                    <div className="min-w-[45mm] text-center text-slate-800">
                      <p>Mengetahui,</p>
                      <div className="flex h-[16mm] items-center justify-center">
                        {signatureUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={signatureUrl} alt="" className="max-h-[16mm] max-w-[38mm] object-contain" />
                        )}
                      </div>
                      <p className="border-t border-slate-700 pt-1 font-semibold">{template.personSigner || '-'}</p>
                    </div>
                  </div>
                )}
                <div className="mt-2 flex items-center justify-between border-t border-slate-300 pt-1.5 text-[6.5pt]">
                  <span>Data halaman aplikasi {reportPage} · {reportTotal} total data</span>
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
