import { useMemo, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import {
  CheckCircle2,
  AlertCircle,
  Pencil,
  Plus,
} from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ImagePreview } from '@/components/ui/image-preview';
import { LoadingState } from '@/components/ui/loading-state';
import { PageHeader } from '@/components/ui/page-header';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import GeneralJournalDetailCards from '@/components/features/general-journal/GeneralJournalDetailCards';
import GeneralJournalEntriesTable from '@/components/features/general-journal/GeneralJournalEntriesTable';
import BillingPaymentForm from '@/components/features/general-journal/BillingPaymentForm';
import BillingPaymentCreateDialog from '@/components/features/general-journal/BillingPaymentCreateDialog';
import BillingPaymentEditDialog from '@/components/features/general-journal/BillingPaymentEditDialog';
import BillingPaymentDeleteDialog from '@/components/features/general-journal/BillingPaymentDeleteDialog';
import ToggleGeneralJournalPostingDialog from '@/components/features/general-journal/ToggleGeneralJournalPostingDialog';
import { useGeneralJournalDetail } from '@/hooks/useGeneralJournal';
import { useAccounts } from '@/hooks/useAccount';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import type {
  GeneralJournalBillingCash,
  GeneralJournalBillingPayment,
} from '@/@types/general-journal.types';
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
  const proofUrl = buildProofUrl(journal?.payment_proof);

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

  const allCashes = useMemo(() => {
    const list: GeneralJournalBillingCash[] = [];
    billings.forEach((b) => {
      if (b.cashes) list.push(...b.cashes);
    });
    return list;
  }, [billings]);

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
  const hasBillings = allPayments.length > 0 || billings.length > 0;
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

  // Syarat Tandai Lunas: payments tidak kosong & seimbang
  const isPrimarySettled = isBalanced;
  const canMarkPaid = canEdit && !isPaid && allPayments.length > 0 && isBalanced;

  const totalAmount = Math.max(totalDebit, totalCredit);

  const markPaidDisabledReason = useMemo(() => {
    if (!canEdit) return 'Anda tidak memiliki hak akses untuk mengubah status jurnal.';
    if (isPaid) return 'Jurnal ini sudah ditandai lunas.';
    if (!hasBillings) return 'Jurnal tidak dapat ditandai lunas tanpa item billing.';
    if (!isPrimarySettled) {
      const neededSide = isJournalCredit ? 'kredit' : 'debet';
      const neededAmount = isJournalCredit ? totalCredit : totalDebit;
      const neededRemaining = isJournalCredit ? remainingCredit : remainingDebit;
      return `Pembayaran ${neededSide} sebesar ${currenciesFormat(isUsd ? 'usd' : 'idr', neededAmount)} wajib dilunasi terlebih dahulu (Sisa ${neededSide}: ${currenciesFormat(isUsd ? 'usd' : 'idr', neededRemaining)}).`;
    }
    return '';
  }, [canEdit, hasBillings, isPrimarySettled, isPaid, isJournalCredit, totalCredit, totalDebit, remainingCredit, remainingDebit, isUsd]);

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

      <div className="space-y-6">
        {/* PageHeader per file-instruction.md standard */}
        <PageHeader
          breadcrumbs={[
            { label: 'Jurnal Umum', onClick: backToList },
            { label: 'Detail Jurnal' },
          ]}
          title="Detail Jurnal Umum"
          subtitle={
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-800">{journal.code}</span>

              {/* Status Lunas / Posting Badge */}
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full px-2.5 py-0.5 font-semibold text-xs',
                  isPaid
                    ? isBalanced
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-700'
                    : isPrimarySettled
                      ? 'border-blue-200 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-slate-100 text-slate-700',
                )}
              >
                {isPaid ? <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> : null}
                {isPaid
                  ? isBalanced
                    ? 'Lunas & Seimbang'
                    : 'Lunas (Belum Seimbang)'
                  : isPrimarySettled
                    ? `${isJournalCredit ? 'Kredit' : 'Debet'} Lunas (Siap Posting)`
                    : 'Draft (Belum Lunas)'}
              </Badge>

              {/* Tipe Jurnal Badge */}
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full px-2.5 py-0.5 font-semibold text-xs',
                  isJournalCredit
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700',
                )}
              >
                Tipe: {isJournalCredit ? 'Kredit' : 'Debet'}
              </Badge>

              {/* Status Keseimbangan (Balanced) Badge */}
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full px-2.5 py-0.5 font-semibold text-xs',
                  isBalanced
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-rose-200 bg-rose-50 text-rose-700',
                )}
              >
                {isBalanced ? (
                  <>
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                    Seimbang (Balanced)
                  </>
                ) : (
                  <>
                    <AlertCircle className="mr-1 h-3.5 w-3.5" />
                    Belum Seimbang
                  </>
                )}
              </Badge>

              {/* Mata Uang Badge */}
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full px-2.5 py-0.5 font-semibold text-xs',
                  isUsd
                    ? 'border-blue-200 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-slate-100 text-slate-700',
                )}
              >
                {isUsd ? 'Transaksi USD ($)' : 'Transaksi IDR (Rp)'}
              </Badge>
            </div>
          }
          onBack={backToList}
          actions={
            <>
              {/* Tombol Edit Jurnal (hanya sebelum diposting) */}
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

              {/* Tombol Cepat: Bayar Sisi Wajib / Seimbang */}
              {canEdit && !isPaid && primaryBilling?.id && (
                isJournalCredit ? (
                  <>
                    {!isCreditSettled ? (
                      <Button
                        type="button"
                        onClick={() => handleOpenAddPayment('credit')}
                        className="h-9 gap-1.5 bg-rose-600 hover:bg-rose-700 text-white"
                      >
                        <Plus className="h-4 w-4" />
                        Bayar Kredit (Wajib)
                      </Button>
                    ) : null}

                    {!(isPaid && isBalanced) && !isDebitSettled ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleOpenAddPayment('debit')}
                        className="h-9 gap-1.5 border-emerald-300 text-emerald-700 hover:bg-emerald-50 bg-white"
                      >
                        <Plus className="h-4 w-4" />
                        Bayar Debet (Seimbang)
                      </Button>
                    ) : null}
                  </>
                ) : (
                  <>
                    {!isDebitSettled ? (
                      <Button
                        type="button"
                        onClick={() => handleOpenAddPayment('debit')}
                        className="h-9 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        <Plus className="h-4 w-4" />
                        Bayar Debet (Wajib)
                      </Button>
                    ) : null}

                    {!(isPaid && isBalanced) && !isCreditSettled ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleOpenAddPayment('credit')}
                        className="h-9 gap-1.5 border-rose-300 text-rose-700 hover:bg-rose-50 bg-white"
                      >
                        <Plus className="h-4 w-4" />
                        Bayar Kredit (Seimbang)
                      </Button>
                    ) : null}
                  </>
                )
              )}

              {/* Tombol Tandai Lunas / Batal Tandai Lunas */}
              {canEdit ? (
                isPaid ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="border-slate-300 text-slate-700 hover:bg-slate-50 h-9"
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
                      {/* PENTING: Bungkus span jika Button berpotensi disabled per file-instruction.md */}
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
                          ? 'Menandai jurnal sebagai lunas dan seimbang akan membukukan transaksi secara resmi ke Laporan Keuangan.'
                          : 'Menandai jurnal sebagai lunas. Sisi kredit belum seimbang, namun Anda masih dapat melunasi kredit setelah ini.'
                        : markPaidDisabledReason}
                    </TooltipContent>
                  </Tooltip>
                )
              ) : null}
            </>
          }
        />

        {/* Section 1: Detail Overview Cards (Informasi & Informasi Nominal Jurnal) */}
        <GeneralJournalDetailCards
          journal={journal}
          cashes={primaryBilling?.cashes ?? allCashes}
          isPaid={isPaid}
          isBalanced={isBalanced}
          isUsd={isUsd}
          totalDebit={totalDebit}
          totalCredit={totalCredit}
          paidDebit={paidDebit}
          paidCredit={paidCredit}
          remainingDebit={remainingDebit}
          remainingCredit={remainingCredit}
          isDebitSettled={isDebitSettled}
          isCreditSettled={isCreditSettled}
          cashesCount={allCashes.length}
          paymentsCount={allPayments.length}
          proofUrl={proofUrl}
          onPreviewProof={(url) => setPreviewUrl(url)}
        />

        {/* Section 2: Tabel Pembayaran Jurnal Umum */}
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

        {/* Dialog Tambah Pembayaran Dual (Debet / Kredit) */}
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

        {/* Dialog Edit Pembayaran Dual */}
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

        {/* Dialog Hapus Pembayaran Dual */}
        <BillingPaymentDeleteDialog
          open={isPaymentDeleteOpen}
          onOpenChange={setIsPaymentDeleteOpen}
          payment={selectedPayment}
          journalId={journal.id}
          isPaid={isPaid}
          isUsd={isUsd}
        />

        {/* Dialog Posting Status */}
        <ToggleGeneralJournalPostingDialog
          open={isToggleOpen}
          onOpenChange={setIsToggleOpen}
          data={journal}
          targetStatus={targetStatus}
        />

        {/* Preview Bukti Gambar */}
        <ImagePreview
          open={previewUrl !== null}
          onClose={() => setPreviewUrl(null)}
          src={previewUrl}
        />
      </div>
    </DashboardLayout>
  );
}
