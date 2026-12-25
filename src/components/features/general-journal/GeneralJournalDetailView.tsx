import { useMemo, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import {
  AlertCircle,
  Building2,
  Calculator,
  CalendarDays,
  CheckCircle2,
  Coins,
  ExternalLink,
  FileText,
  Paperclip,
  Pencil,
  Plus,
  WalletCards,
} from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { CopyBox } from '@/components/ui/copy-box';
import { ImagePreview } from '@/components/ui/image-preview';
import { LoadingState } from '@/components/ui/loading-state';
import { PageHeader } from '@/components/ui/page-header';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import GeneralJournalEntriesTable from '@/components/features/general-journal/GeneralJournalEntriesTable';
import BillingPaymentCreateDialog from '@/components/features/general-journal/BillingPaymentCreateDialog';
import BillingPaymentEditDialog from '@/components/features/general-journal/BillingPaymentEditDialog';
import BillingPaymentDeleteDialog from '@/components/features/general-journal/BillingPaymentDeleteDialog';
import ToggleGeneralJournalPostingDialog from '@/components/features/general-journal/ToggleGeneralJournalPostingDialog';
import { useGeneralJournalDetail } from '@/hooks/useGeneralJournal';
import { useAccounts } from '@/hooks/useAccount';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import type { GeneralJournalBillingPayment } from '@/@types/general-journal.types';
import { cn } from '@/lib/utils';

interface Props {
  journalId?: number;
}

const buildProofUrl = (path?: string | null) => {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;

  const base = process.env.NEXT_PUBLIC_API_URL ?? 'https://wajirabackend.hawk-dev.com';
  return `${base.replace(/\/$/, '')}/storage/${path.replace(/^\/+/, '')}`;
};

const formatDate = (value?: string) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const isImageFile = (path?: string | null) => {
  if (!path) return false;
  const clean = path.split('?')[0]?.toLowerCase() ?? '';
  return /\.(jpe?g|png|webp|gif|bmp|svg)$/i.test(clean);
};

export default function GeneralJournalDetailView({ journalId }: Props) {
  const router = useRouter();
  const slug = router.query.slug;
  const basePath = typeof slug === 'string'
    ? `/dashboard/${slug}/finance/jurnal-umum`
    : '/dashboard';

  const { hasPermission } = usePermissionGuard();
  const canEdit = hasPermission('finance:edit');

  // Dialog States
  const [isToggleOpen, setIsToggleOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState(false);
  const [isAddPaymentOpen, setIsAddPaymentOpen] = useState(false);
  const [paymentDialogType, setPaymentDialogType] = useState<'debit' | 'credit'>('debit');
  const [selectedPayment, setSelectedPayment] = useState<GeneralJournalBillingPayment | null>(null);
  const [isPaymentEditOpen, setIsPaymentEditOpen] = useState(false);
  const [isPaymentDeleteOpen, setIsPaymentDeleteOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Detail Query
  const detailQuery = useGeneralJournalDetail(journalId, {
    enabled: typeof journalId === 'number' && Number.isFinite(journalId),
    refetchInterval: false,
  });

  const journal = detailQuery.data;
  const isPaid = Boolean(journal?.is_paid);
  const isUsd = Boolean(journal?.is_usd_transaction);
  const currency = isUsd ? 'usd' : 'idr';
  const proofUrl = buildProofUrl(journal?.payment_proof);
  const isProofImage = isImageFile(journal?.payment_proof) || isImageFile(proofUrl);

  // Accounts Query for Payments
  const accountQuery = useAccounts({
    page: 1,
    perPage: 1000,
    search: '',
    company_id: journal?.company_id,
    enabled: Boolean(journal?.company_id),
  });
  const accountOptions = useMemo(() => accountQuery.data?.data ?? [], [accountQuery.data?.data]);

  // Aggregate direct payments (with legacy billings fallback)
  const billings = useMemo(() => journal?.billings ?? [], [journal?.billings]);
  const primaryBilling = billings[0];

  const allPayments = useMemo(() => {
    if (Array.isArray(journal?.payments) && journal.payments.length > 0) {
      return journal.payments;
    }
    const list: GeneralJournalBillingPayment[] = [];
    billings.forEach((b) => {
      if (b.payments) list.push(...b.payments);
    });
    return list;
  }, [journal?.payments, billings]);

  // Akumulasi Pembayaran Dual: Debet & Kredit langsung dari payments
  const paidDebit = useMemo(() => {
    if (journal?.paid_debit !== undefined) return Number(journal.paid_debit);
    if (journal?.total_debit !== undefined) return Number(journal.total_debit);
    return allPayments
      .filter((p) => p.type === 'debit')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  }, [journal?.paid_debit, journal?.total_debit, allPayments]);

  const paidCredit = useMemo(() => {
    if (journal?.paid_credit !== undefined) return Number(journal.paid_credit);
    if (journal?.total_credit !== undefined) return Number(journal.total_credit);
    return allPayments
      .filter((p) => p.type === 'credit')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  }, [journal?.paid_credit, journal?.total_credit, allPayments]);

  const totalDebit = paidDebit;
  const totalCredit = paidCredit;
  const isJournalCredit = totalCredit > 0 && totalDebit === 0;

  const remainingDebit = Math.max(0, totalCredit - paidDebit);
  const remainingCredit = Math.max(0, totalDebit - paidCredit);

  const isDebitSettled = totalDebit > 0 && (totalCredit === 0 || paidDebit >= totalCredit);
  const isCreditSettled = totalCredit > 0 && (totalDebit === 0 || paidCredit >= totalDebit);

  // Keseimbangan Jurnal: True jika debit & kredit > 0 dan seimbang
  const isBalanced = useMemo(() => {
    if (journal?.is_balanced !== undefined) return Boolean(journal.is_balanced);
    return totalDebit > 0 && totalCredit > 0 && Math.abs(totalDebit - totalCredit) < 0.01;
  }, [journal?.is_balanced, totalDebit, totalCredit]);

  // Tandai Lunas dibuka tanpa mengharuskan jurnal seimbang terlebih dahulu
  const canMarkPaid = canEdit && !isPaid && allPayments.length > 0;
  const totalAmount = Math.max(totalDebit, totalCredit);
  const balanceDifference = Math.abs(totalDebit - totalCredit);

  const markPaidDisabledReason = useMemo(() => {
    if (!canEdit) return 'Anda tidak memiliki hak akses untuk mengubah status jurnal.';
    if (isPaid) return 'Jurnal ini sudah ditandai lunas.';
    if (allPayments.length === 0) return 'Jurnal tidak dapat ditandai lunas tanpa rincian item jurnal.';
    return '';
  }, [canEdit, isPaid, allPayments.length]);

  const backToList = () => void router.push(basePath);

  const handleOpenAddPayment = (defaultType: 'debit' | 'credit' = 'debit') => {
    setPaymentDialogType(defaultType);
    setIsAddPaymentOpen(true);
  };

  if (detailQuery.isLoading) {
    return (
      <DashboardLayout>
        <LoadingState variant="page" text="Memuat detail jurnal umum..." />
      </DashboardLayout>
    );
  }

  if (detailQuery.isError || !journal) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <PageHeader
            title="Detail Jurnal Umum"
            subtitle="Data jurnal tidak dapat ditampilkan"
            onBack={backToList}
          />
          <Card className="rounded-md border-red-200 bg-red-50 shadow-none">
            <CardContent className="p-6 text-sm text-red-700">
              <p className="font-semibold">Data jurnal umum tidak ditemukan.</p>
              <p className="mt-1 text-red-600">Periksa kembali ID jurnal pada URL browser Anda.</p>
              <div className="mt-4">
                <Button type="button" variant="outline" onClick={backToList}>
                  Kembali ke Daftar
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <Head>
        <title>Detail Jurnal Umum {journal.code} - Wajira Dashboard</title>
      </Head>

      <div className="space-y-8">
        <PageHeader
          breadcrumbs={[
            { label: 'Jurnal Umum', onClick: backToList },
            { label: 'Detail Jurnal' },
          ]}
          title="Detail Jurnal Umum"
          subtitle={
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-800">{journal.code}</span>
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                  isPaid
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-slate-100 text-slate-700',
                )}
              >
                {isPaid ? <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> : null}
                {isPaid ? 'Lunas' : 'Draft (Belum Lunas)'}
              </Badge>
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                  isBalanced
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700',
                )}
              >
                {isBalanced ? (
                  <>
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                    Seimbang
                  </>
                ) : (
                  <>
                    <AlertCircle className="mr-1 h-3.5 w-3.5" />
                    Belum Seimbang
                  </>
                )}
              </Badge>
            </div>
          }
          onBack={backToList}
          actions={
            <>
              {!isPaid && canEdit ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void router.push(`${basePath}/${journal.id}/edit`)}
                  className="btn-outline h-9"
                >
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit Jurnal
                </Button>
              ) : null}

              {canEdit && !isPaid && primaryBilling?.id && (
                isJournalCredit ? (
                  <>
                    {!isCreditSettled ? (
                      <Button
                        type="button"
                        onClick={() => handleOpenAddPayment('credit')}
                        className="h-9 gap-1.5 bg-rose-600 text-white hover:bg-rose-700"
                      >
                        <Plus className="h-4 w-4" />
                        Bayar Kredit
                      </Button>
                    ) : null}
                    {!isDebitSettled ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleOpenAddPayment('debit')}
                        className="h-9 gap-1.5 border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50"
                      >
                        <Plus className="h-4 w-4" />
                        Bayar Debet
                      </Button>
                    ) : null}
                  </>
                ) : (
                  <>
                    {!isDebitSettled ? (
                      <Button
                        type="button"
                        onClick={() => handleOpenAddPayment('debit')}
                        className="h-9 gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        <Plus className="h-4 w-4" />
                        Bayar Debet
                      </Button>
                    ) : null}
                    {!isCreditSettled ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleOpenAddPayment('credit')}
                        className="h-9 gap-1.5 border-rose-300 bg-white text-rose-700 hover:bg-rose-50"
                      >
                        <Plus className="h-4 w-4" />
                        Bayar Kredit
                      </Button>
                    ) : null}
                  </>
                )
              )}

              {canEdit ? (
                isPaid ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 border-slate-300 text-slate-700 hover:bg-slate-50"
                    onClick={() => {
                      setTargetStatus(false);
                      setIsToggleOpen(true);
                    }}
                  >
                    Batal Tandai Lunas
                  </Button>
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="inline-block">
                        <Button
                          type="button"
                          variant="success"
                          disabled={!canMarkPaid}
                          onClick={() => {
                            setTargetStatus(true);
                            setIsToggleOpen(true);
                          }}
                          className="h-9"
                        >
                          <CheckCircle2 className="mr-2 h-4 w-4" />
                          Tandai Lunas
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="max-w-xs text-center text-xs">
                      {canMarkPaid
                        ? isBalanced
                          ? 'Menandai jurnal sebagai lunas dan seimbang akan membukukan transaksi ke Laporan Keuangan.'
                          : 'Jurnal dapat ditandai lunas meskipun belum seimbang.'
                        : markPaidDisabledReason}
                    </TooltipContent>
                  </Tooltip>
                )
              ) : null}
            </>
          }
        />

        {/* Section 1: Informasi Jurnal Umum */}
        <CollapsibleBox
          title="Informasi Jurnal Umum"
          description="Detail kode jurnal, tanggal transaksi, perusahaan, dan lampiran dokumen."
          icon={FileText}
          defaultExpanded
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Kode Jurnal</p>
              <div className="flex h-11 items-center rounded-md border border-slate-200 bg-slate-50 px-3">
                <CopyBox text={journal.code || '-'} />
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Tanggal Transaksi</p>
              <div className="flex h-11 items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700">
                <CalendarDays className="h-4 w-4 text-slate-400" />
                <span>{formatDate(journal.date)}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Perusahaan / Tenant</p>
              <div className="flex h-11 items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700">
                <Building2 className="h-4 w-4 text-slate-400" />
                <span className="truncate">{journal.company?.name || 'Wajira'}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Mata Uang Transaksi</p>
              <div className="flex h-11 items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700">
                <Coins className="h-4 w-4 text-slate-400" />
                <span>{isUsd ? 'USD - Dollar Amerika' : 'IDR - Rupiah Indonesia'}</span>
              </div>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <p className="text-xs font-medium text-slate-500">Keterangan Transaksi</p>
              <div className="min-h-[76px] rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 whitespace-pre-wrap">
                {journal.note || <span className="italic text-slate-400">Tidak ada catatan transaksi</span>}
              </div>
            </div>

            {proofUrl ? (
              <div className="space-y-1.5 md:col-span-2">
                <p className="text-xs font-medium text-slate-500">Bukti Lampiran</p>
                <div className="flex flex-wrap items-center gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
                  <Paperclip className="h-4 w-4 text-slate-400" />
                  <span className="text-xs text-slate-600 truncate max-w-md">{journal.payment_proof}</span>
                  {isProofImage ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs"
                      onClick={() => setPreviewUrl(proofUrl)}
                    >
                      Lihat Bukti
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs"
                      asChild
                    >
                      <a href={proofUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                        Buka Dokumen
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </CollapsibleBox>

        {/* Section 2: Ringkasan Nominal & Keseimbangan */}
        <CollapsibleBox
          title="Ringkasan Nominal & Keseimbangan"
          description="Ringkasan total debit, total kredit, selisih, dan status keseimbangan jurnal."
          icon={Calculator}
          defaultExpanded
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Total Debet</p>
              <div className="flex h-11 items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-emerald-700">
                {currenciesFormat(currency, totalDebit)}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Total Kredit</p>
              <div className="flex h-11 items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-rose-700">
                {currenciesFormat(currency, totalCredit)}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Selisih Neraca</p>
              <div className="flex h-11 items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-700">
                {currenciesFormat(currency, balanceDifference)}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Status Keseimbangan</p>
              <div className="flex h-11 items-center rounded-md border border-slate-200 bg-slate-50 px-3">
                <Badge
                  variant="outline"
                  className={cn(
                    'font-semibold',
                    isBalanced
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-700',
                  )}
                >
                  {isBalanced ? 'Seimbang (Balanced)' : 'Belum Seimbang'}
                </Badge>
              </div>
            </div>
          </div>
        </CollapsibleBox>

        {/* Section 3: Rincian Item Jurnal Umum */}
        <CollapsibleBox
          title="Rincian Item Jurnal Umum"
          description="Daftar akun COA dan nominal debit/kredit pada jurnal umum ini."
          icon={WalletCards}
          defaultExpanded
        >
          <GeneralJournalEntriesTable
            journal={journal}
            payments={allPayments}
            billingId={journal.id}
            accounts={accountOptions}
            isAccountsLoading={accountQuery.isLoading}
            isPaid={isPaid}
            canEdit={canEdit}
            isUsd={isUsd}
            totalDebit={totalDebit}
            totalCredit={totalCredit}
            paidDebit={paidDebit}
            paidCredit={paidCredit}
            remainingDebit={remainingDebit}
            remainingCredit={remainingCredit}
            isDebitSettled={isDebitSettled}
            isCreditSettled={isCreditSettled}
            onAddPayment={(type) => handleOpenAddPayment(type || (isDebitSettled ? 'credit' : 'debit'))}
            onEditPayment={(payment) => {
              setSelectedPayment(payment);
              setIsPaymentEditOpen(true);
            }}
            onDeletePayment={(payment) => {
              setSelectedPayment(payment);
              setIsPaymentDeleteOpen(true);
            }}
          />
        </CollapsibleBox>

        {/* Dialogs */}
        <BillingPaymentCreateDialog
          open={isAddPaymentOpen}
          onOpenChange={setIsAddPaymentOpen}
          billingId={journal.id}
          journalId={journal.id}
          totalAmount={totalAmount}
          remainingDebit={remainingDebit}
          remainingCredit={remainingCredit}
          paidDebit={paidDebit}
          paidCredit={paidCredit}
          isPaid={isPaid}
          defaultType={paymentDialogType}
          accounts={accountOptions}
          isAccountsLoading={accountQuery.isLoading}
          isUsd={isUsd}
        />

        <BillingPaymentEditDialog
          open={isPaymentEditOpen}
          onOpenChange={setIsPaymentEditOpen}
          payment={selectedPayment}
          journalId={journal.id}
          totalAmount={totalAmount}
          remainingDebit={remainingDebit}
          remainingCredit={remainingCredit}
          isPaid={isPaid}
          accounts={accountOptions}
          isUsd={isUsd}
        />

        <BillingPaymentDeleteDialog
          open={isPaymentDeleteOpen}
          onOpenChange={setIsPaymentDeleteOpen}
          payment={selectedPayment}
          journalId={journal.id}
          isPaid={isPaid}
          isUsd={isUsd}
        />

        <ToggleGeneralJournalPostingDialog
          open={isToggleOpen}
          onOpenChange={setIsToggleOpen}
          data={journal}
          targetStatus={targetStatus}
        />

        <ImagePreview
          open={previewUrl !== null}
          onClose={() => setPreviewUrl(null)}
          src={previewUrl}
        />
      </div>
    </DashboardLayout>
  );
}
