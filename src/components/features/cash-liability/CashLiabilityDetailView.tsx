import { useMemo, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Landmark,
  Pencil,
  Phone,
  ReceiptText,
  UserRound,
  WalletCards,
} from 'lucide-react';
import type { CashLiabilityPaymentCashFlow, CashLiabilityTransactionType } from '@/@types/cash-liability.types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Badge } from '@/components/ui/badge';
import BaseTable, { type ColumnDef } from '@/components/ui/base-table';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CopyBox } from '@/components/ui/copy-box';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { formatDate } from '@/components/ui/format-date';
import { LoadingState } from '@/components/ui/loading-state';
import { PageHeader } from '@/components/ui/page-header';
import { Progress } from '@/components/ui/progress';
import { TextTruncate } from '@/components/ui/text-truncate';
import { useCompany } from '@/contexts/CompanyContext';
import { useCashLiabilityDetail } from '@/hooks/useCashLiability';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import { cn } from '@/lib/utils';
import { CashLiabilityFormDialog } from './CashLiabilityFormDialog';
import { LiabilityCategoryBadge } from './liability-category.utils';
import { getLiabilityPersonDisplay, getLiabilityUserColumnLabel } from './liability-report.utils';

const getSourceTransactionHref = (
  slug: string,
  source?: { id?: number | null; type?: string | null; label?: string } | null,
) => {
  if (!slug || !source?.id) return undefined;
  if (source.label === 'Penjualan Unit') return `/dashboard/${slug}/transaksi/penjualan-unit/${source.id}`;
  if (source.label === 'Pembelian Unit') return `/dashboard/${slug}/transaksi/pembelian-unit/${source.id}`;
  if (source.label === 'Penjualan Sparepart') return `/dashboard/${slug}/transaksi/penjualan-sparepart/${source.id}`;
  if (source.label === 'Pembelian Sparepart') return `/dashboard/${slug}/transaksi/pembelian-sparepart/${source.id}`;
  if (source.type === 'do_invoice') return `/dashboard/${slug}/do-invoice/detail/${source.id}`;
  return undefined;
};

interface CashLiabilityDetailViewProps {
  transactionType: CashLiabilityTransactionType;
}

const toneClasses = {
  green: 'border-emerald-100 bg-emerald-50/40 text-emerald-700',
  red: 'border-rose-100 bg-rose-50/40 text-rose-700',
  blue: 'border-blue-100 bg-blue-50/40 text-blue-700',
  amber: 'border-amber-100 bg-amber-50/40 text-amber-700',
};

function SummaryCard({
  label,
  value,
  subValue,
  description,
  tone,
  icon,
}: {
  label: string;
  value: string;
  subValue?: string;
  description: string;
  tone: keyof typeof toneClasses;
  icon: React.ReactNode;
}) {
  return (
    <Card className={cn('rounded-md shadow-none', toneClasses[tone])}>
      <CardContent className="flex items-start justify-between gap-4 p-5">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider opacity-75">{label}</p>
          <p className="mt-2 break-words text-lg font-semibold text-slate-900 sm:text-xl">{value}</p>
          {subValue ? <p className="mt-0.5 text-xs font-medium text-slate-700">{subValue}</p> : null}
          <p className="mt-1 text-xs opacity-75">{description}</p>
        </div>
        <div className="rounded-md border border-current/10 bg-white/70 p-2.5">{icon}</div>
      </CardContent>
    </Card>
  );
}

function DetailItem({ label, children, icon }: { label: string; children: React.ReactNode; icon: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500">{icon}</div>
      <div className="min-w-0 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
        <div className="text-sm font-medium text-slate-800">{children}</div>
      </div>
    </div>
  );
}

export function CashLiabilityDetailView({ transactionType }: CashLiabilityDetailViewProps) {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';
  const id = typeof router.query.id === 'string' ? router.query.id : undefined;
  const { companyId } = useCompany();
  const companyNumber = Number(companyId || 0);
  const { hasPermission } = usePermissionGuard();
  const canEdit = hasPermission('finance:edit');

  const isPayable = transactionType === 'payable';
  const listLabel = isPayable ? 'Data Hutang' : 'Data Piutang';
  const listPath = `/dashboard/${slug}/finance/${isPayable ? 'data-hutang' : 'data-piutang'}`;

  const [isEditOpen, setIsEditOpen] = useState(false);

  const detailQuery = useCashLiabilityDetail(id, {
    enabled: router.isReady && Boolean(id),
  });
  const detail = detailQuery.data;

  const paymentColumns = useMemo<ColumnDef<CashLiabilityPaymentCashFlow>[]>(
    () => [
      {
        header: 'KODE KAS HARIAN',
        accessorKey: 'code',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <CopyBox
            text={item.code}
            href={`/dashboard/${slug}/finance/transaksi-kas-harian/${item.id}`}
          />
        ),
      },
      {
        header: 'TANGGAL',
        accessorKey: 'date',
        sortable: true,
        alignment: 'left',
        cell: (item) => <span className="whitespace-nowrap text-slate-700">{item.date ? formatDate(item.date) : '-'}</span>,
      },
      {
        header: 'TIPE',
        accessorKey: 'transaction_type',
        sortable: true,
        alignment: 'left',
        cell: (item) => {
          const isDebet = item.transaction_type === 'debet';
          return (
            <Badge
              variant="outline"
              className={
                isDebet
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold'
                  : 'border-rose-200 bg-rose-50 text-rose-700 font-semibold'
              }
            >
              {isDebet ? <ArrowDownLeft className="mr-1 h-3 w-3" /> : <ArrowUpRight className="mr-1 h-3 w-3" />}
              {isDebet ? 'Debet' : 'Kredit'}
            </Badge>
          );
        },
      },
      {
        header: 'CATATAN',
        accessorKey: 'note',
        sortable: true,
        alignment: 'left',
        cell: (item) => <TextTruncate text={item.note || '-'} maxLength={40} />,
      },
      {
        header: 'NOMINAL',
        accessorKey: 'amount',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <span className="font-semibold text-slate-900 whitespace-nowrap">
            {currenciesFormat(item.is_usd_transaction ? 'usd' : 'idr', item.amount)}
          </span>
        ),
      },
      {
        header: 'POSTING',
        accessorKey: 'is_posted',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <Badge
            variant="outline"
            className={
              item.is_posted
                ? 'border-blue-200 bg-blue-50 text-blue-700 font-semibold'
                : 'border-slate-200 bg-slate-50 text-slate-600 font-medium'
            }
          >
            {item.is_posted ? 'Posted' : 'Draft'}
          </Badge>
        ),
      },
      {
        header: 'STATUS BAYAR',
        accessorKey: 'is_paid',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <Badge
            variant="outline"
            className={
              item.is_paid
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold'
                : 'border-amber-200 bg-amber-50 text-amber-700 font-semibold'
            }
          >
            {item.is_paid ? 'Lunas' : 'Belum Lunas'}
          </Badge>
        ),
      },
    ],
    [slug],
  );

  if (detailQuery.isLoading || !router.isReady) {
    return (
      <DashboardLayout>
        <LoadingState variant="page" />
      </DashboardLayout>
    );
  }

  if (detailQuery.isError || !detail) {
    return (
      <DashboardLayout>
        <div className="space-y-4">
          <PageHeader
            breadcrumbs={[{ label: listLabel, onClick: () => void router.push(listPath) }, { label: 'Detail' }]}
            title={`Detail ${listLabel}`}
            onBack={() => void router.push(listPath)}
          />
          <div className="rounded-md border border-rose-200 bg-rose-50 p-6 text-center">
            <p className="text-sm text-rose-700">
              {detailQuery.error instanceof Error ? detailQuery.error.message : `Gagal memuat detail ${listLabel.toLowerCase()}`}
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void detailQuery.refetch()}>
              Coba Lagi
            </Button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const currency = detail.cash_flow?.is_usd_transaction ? 'usd' : 'idr';
  const isSystem = detail.source_by === 'system';
  const progressPct = Math.min(100, Math.max(0, Number(detail.paid_percentage || 0)));
  const personDisplay = getLiabilityPersonDisplay(detail);
  const personLabel = getLiabilityUserColumnLabel(transactionType);
  const sourceTxHref = getSourceTransactionHref(slug, detail.cash_flow?.source_transaction);

  return (
    <DashboardLayout>
      <Head>
        <title>Detail {listLabel} - Wajira Dashboard</title>
      </Head>

      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: listLabel, onClick: () => void router.push(listPath) },
            { label: 'Detail' },
          ]}
          title={`Detail ${listLabel}`}
          subtitle={
            <div className="flex flex-wrap items-center gap-2">
              <span>{isPayable ? 'Informasi kewajiban hutang dan riwayat pelunasan' : 'Informasi tagihan piutang dan riwayat pelunasan'}</span>
              <Badge
                variant="outline"
                className={cn(
                  detail.is_paid
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : detail.is_overdue
                      ? 'border-rose-200 bg-rose-50 text-rose-700'
                      : 'border-amber-200 bg-amber-50 text-amber-700',
                )}
              >
                {detail.is_paid ? (
                  <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                ) : detail.is_overdue ? (
                  <AlertTriangle className="mr-1 h-3.5 w-3.5" />
                ) : null}
                {detail.is_paid ? 'Lunas' : detail.is_overdue ? 'Jatuh Tempo' : 'Belum Lunas'}
              </Badge>
              <Badge
                variant="outline"
                className={
                  isSystem
                    ? 'border-blue-200 bg-blue-50 text-blue-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700'
                }
              >
                Sumber: {isSystem ? 'Sistem' : 'Manual'}
              </Badge>
              <LiabilityCategoryBadge
                category={detail.liability_category}
                label={detail.liability_category_label}
              />
            </div>
          }
          onBack={() => void router.push(listPath)}
          actions={
            <>
              {!isSystem && canEdit ? (
                <Button type="button" variant="outline" onClick={() => setIsEditOpen(true)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit Data
                </Button>
              ) : null}
              {detail.cash_flow_id ? (
                <Button
                  type="button"
                  variant="default"
                  className="btn-primary"
                  onClick={() => void router.push(`/dashboard/${slug}/finance/transaksi-kas-harian/${detail.cash_flow_id}`)}
                >
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Lihat Kas Harian
                </Button>
              ) : null}
            </>
          }
        />

        {/* Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCard
            label={isPayable ? 'Nominal Pokok Hutang' : 'Nominal Pokok Piutang'}
            value={currenciesFormat(currency, detail.principal_amount)}
            description="Total nilai pokok tercatat"
            tone="blue"
            icon={<WalletCards className="h-5 w-5" />}
          />
          <SummaryCard
            label="Total Terbayar"
            value={currenciesFormat(currency, detail.total_paid)}
            subValue={`Progres: ${progressPct.toFixed(0)}%`}
            description="Akumulasi pembayaran lunas"
            tone="green"
            icon={<CheckCircle2 className="h-5 w-5" />}
          />
          <SummaryCard
            label={isPayable ? 'Sisa Hutang' : 'Sisa Piutang'}
            value={currenciesFormat(currency, detail.remaining_amount)}
            description={detail.remaining_amount > 0 ? 'Belum dilunasi sepenuhnya' : 'Sudah lunas'}
            tone={detail.remaining_amount > 0 ? 'red' : 'green'}
            icon={<Clock className="h-5 w-5" />}
          />
          <SummaryCard
            label="Jatuh Tempo"
            value={detail.due_date ? formatDate(detail.due_date) : '-'}
            subValue={detail.last_payment_at ? `Bayar terakhir: ${formatDate(detail.last_payment_at)}` : undefined}
            description="Batas tanggal pelunasan"
            tone="amber"
            icon={<CalendarDays className="h-5 w-5" />}
          />
        </div>

        {/* Informasi Transaksi */}
        <Card className="rounded-md border-slate-200 shadow-sm">
          <CardHeader className="border-b border-slate-100 py-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>Informasi {listLabel}</CardTitle>
                <CardDescription className="mt-1">
                  Identitas, kategori, sumber pencatatan, dan progres pelunasan
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6 p-4 sm:p-6">
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <DetailItem label="Kode Liability" icon={<ReceiptText className="h-4 w-4" />}>
                <CopyBox text={detail.code} />
              </DetailItem>
              <DetailItem label="Kategori" icon={<Landmark className="h-4 w-4" />}>
                <LiabilityCategoryBadge
                  category={detail.liability_category}
                  label={detail.liability_category_label}
                />
              </DetailItem>
              <DetailItem label="Tanggal Transaksi" icon={<CalendarDays className="h-4 w-4" />}>
                {detail.date || detail.cash_flow?.date ? formatDate(detail.date || detail.cash_flow?.date) : '-'}
              </DetailItem>
              <DetailItem label="Tanggal Jatuh Tempo" icon={<Clock className="h-4 w-4" />}>
                {detail.due_date ? formatDate(detail.due_date) : '-'}
              </DetailItem>
              <DetailItem label="Pembayaran Terakhir" icon={<CheckCircle2 className="h-4 w-4" />}>
                {detail.last_payment_at ? formatDate(detail.last_payment_at) : '-'}
              </DetailItem>
              <DetailItem label="Mata Uang" icon={<WalletCards className="h-4 w-4" />}>
                <Badge variant="outline" className="font-semibold uppercase">
                  {currency}
                </Badge>
              </DetailItem>
              <DetailItem label="Dibuat Pada" icon={<CalendarDays className="h-4 w-4" />}>
                {detail.created_at ? formatDate(detail.created_at, true) : '-'}
              </DetailItem>
              <DetailItem label="Kas Harian Terkait" icon={<ExternalLink className="h-4 w-4" />}>
                {detail.cash_flow?.code && detail.cash_flow_id ? (
                  <CopyBox
                    text={detail.cash_flow.code}
                    href={`/dashboard/${slug}/finance/transaksi-kas-harian/${detail.cash_flow_id}`}
                  />
                ) : (
                  '-'
                )}
              </DetailItem>
            </div>

            <div className="grid gap-6 border-t border-slate-100 pt-5 lg:grid-cols-2">
              <DetailItem label="Keterangan" icon={<FileText className="h-4 w-4" />}>
                <p className="whitespace-pre-line font-normal text-slate-700">
                  {detail.description || detail.cash_flow?.note || '-'}
                </p>
              </DetailItem>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <span>Progres Pelunasan</span>
                  <span className="text-slate-700">
                    {currenciesFormat(currency, detail.total_paid)} / {currenciesFormat(currency, detail.principal_amount)} ({progressPct.toFixed(1)}%)
                  </span>
                </div>
                <Progress value={progressPct} className="h-2.5" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Informasi Person & Kas Harian Asal */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="rounded-md border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-100 py-4">
              <CardTitle className="text-base">Informasi Person ({personLabel})</CardTitle>
              <CardDescription>Data pihak terkait yang tercatat pada {listLabel.toLowerCase()} ini</CardDescription>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              {detail.person || detail.person_name || detail.user ? (
                <div className="grid gap-5 sm:grid-cols-2">
                  <DetailItem label={`Nama (${personLabel})`} icon={<UserRound className="h-4 w-4" />}>
                    {personDisplay.name}
                  </DetailItem>
                  <DetailItem label="Kode Person" icon={<ReceiptText className="h-4 w-4" />}>
                    {detail.person?.code ? <CopyBox text={detail.person.code} /> : '-'}
                  </DetailItem>
                  <DetailItem label="Tipe Person" icon={<Building2 className="h-4 w-4" />}>
                    {detail.person?.type ? (
                      <Badge variant="outline" className="capitalize">
                        {detail.person.type}
                      </Badge>
                    ) : (
                      '-'
                    )}
                  </DetailItem>
                  <DetailItem label="No. Telepon" icon={<Phone className="h-4 w-4" />}>
                    {detail.person?.phone || '-'}
                  </DetailItem>
                </div>
              ) : (
                <p className="text-sm text-slate-500">Tidak ada data person tertaut pada catatan ini.</p>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-md border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-100 py-4">
              <CardTitle className="text-base">Informasi Kas Harian Asal</CardTitle>
              <CardDescription>Rincian transaksi kas harian dan dokumen sumber yang membentuk {listLabel.toLowerCase()}</CardDescription>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              {detail.cash_flow ? (
                <div className="space-y-5">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <DetailItem label="Kode Kas Harian" icon={<ExternalLink className="h-4 w-4" />}>
                      <CopyBox
                        text={detail.cash_flow.code}
                        href={`/dashboard/${slug}/finance/transaksi-kas-harian/${detail.cash_flow.id}`}
                      />
                    </DetailItem>
                    <DetailItem label="Tipe Transaksi Kas" icon={<WalletCards className="h-4 w-4" />}>
                      <Badge
                        variant="outline"
                        className={
                          detail.cash_flow.transaction_type === 'debet'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold'
                            : 'border-rose-200 bg-rose-50 text-rose-700 font-semibold'
                        }
                      >
                        {detail.cash_flow.transaction_type === 'debet' ? 'Debet' : 'Kredit'}
                      </Badge>
                    </DetailItem>
                    <DetailItem label="Tanggal Kas Harian" icon={<CalendarDays className="h-4 w-4" />}>
                      {detail.cash_flow.date ? formatDate(detail.cash_flow.date) : '-'}
                    </DetailItem>
                    <DetailItem label="Jenis / Sumber Arus" icon={<Landmark className="h-4 w-4" />}>
                      <span className="capitalize">
                        {[detail.cash_flow.flow_type, detail.cash_flow.transaction_of?.replace(/_/g, ' ')]
                          .filter(Boolean)
                          .join(' · ') || '-'}
                      </span>
                    </DetailItem>
                    <DetailItem label="Status Kas Harian" icon={<CheckCircle2 className="h-4 w-4" />}>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="outline" className={detail.cash_flow.is_paid ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}>
                          {detail.cash_flow.is_paid ? 'Lunas' : 'Belum Lunas'}
                        </Badge>
                        {detail.cash_flow.is_valid !== undefined ? (
                          <Badge variant="outline" className={detail.cash_flow.is_valid ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-slate-200 bg-slate-50 text-slate-600'}>
                            {detail.cash_flow.is_valid ? 'Valid' : 'Belum Valid'}
                          </Badge>
                        ) : null}
                        {detail.cash_flow.is_posted !== undefined ? (
                          <Badge variant="outline" className={detail.cash_flow.is_posted ? 'border-indigo-200 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-slate-50 text-slate-600'}>
                            {detail.cash_flow.is_posted ? 'Posted' : 'Draft'}
                          </Badge>
                        ) : null}
                      </div>
                    </DetailItem>
                    <DetailItem label="Transaksi Sumber" icon={<ReceiptText className="h-4 w-4" />}>
                      {detail.cash_flow.source_transaction ? (
                        <div className="space-y-1">
                          <div className="text-xs text-slate-500">{detail.cash_flow.source_transaction.label}</div>
                          <CopyBox text={detail.cash_flow.source_transaction.code} href={sourceTxHref} />
                        </div>
                      ) : (
                        '-'
                      )}
                    </DetailItem>
                  </div>

                  {detail.cash_flow.cash_position ? (
                    <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50/60 p-3 text-xs">
                      <div>
                        <span className="text-slate-500">Posisi Debet ({currency.toUpperCase()})</span>
                        <div className="mt-0.5 font-semibold text-emerald-700">
                          {currenciesFormat(
                            currency,
                            currency === 'usd'
                              ? detail.cash_flow.cash_position.debet_usd_total
                              : detail.cash_flow.cash_position.debet_idr_total,
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-500">Posisi Kredit ({currency.toUpperCase()})</span>
                        <div className="mt-0.5 font-semibold text-rose-700">
                          {currenciesFormat(
                            currency,
                            currency === 'usd'
                              ? detail.cash_flow.cash_position.credit_usd_total
                              : detail.cash_flow.cash_position.credit_idr_total,
                          )}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  <DetailItem label="Catatan Kas Harian" icon={<FileText className="h-4 w-4" />}>
                    <p className="whitespace-pre-line font-normal text-slate-700">{detail.cash_flow.note || '-'}</p>
                  </DetailItem>
                </div>
              ) : (
                <p className="text-sm text-slate-500">Entri manual — tidak terhubung ke kas harian asal.</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Riwayat Pembayaran */}
        <Card className="rounded-md border-slate-200 shadow-sm">
          <CardHeader className="border-b border-slate-100 py-5">
            <CardTitle>Riwayat Pembayaran Kas Harian</CardTitle>
            <CardDescription className="mt-1">
              Daftar transaksi kas harian yang ditautkan sebagai pembayaran {listLabel.toLowerCase()} ini
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            <BaseTable
              data={detail.payment_cash_flows ?? []}
              columns={paymentColumns}
              emptyText="Belum ada riwayat pembayaran"
            />
          </CardContent>
        </Card>
      </div>

      {!isSystem && (
        <CashLiabilityFormDialog
          open={isEditOpen}
          onOpenChange={setIsEditOpen}
          transactionType={transactionType}
          companyId={companyNumber || detail.company_id || undefined}
          editingItem={detail}
        />
      )}
    </DashboardLayout>
  );
}
