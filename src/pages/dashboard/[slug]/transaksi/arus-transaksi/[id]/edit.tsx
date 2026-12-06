'use client';

import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import TransactionForm from '@/components/features/transaction/TransactionForm';
import { useUpdateTransaction } from '@/hooks/useTransaction';
import { getTransactionById } from '@/services/transaction.service';
import { Transaction } from '@/@types/transaction.types';
import { useCompany } from '@/contexts/CompanyContext';
import { TransactionFormValues } from '@/scheme/transaction.schema';
import { PageHeader } from '@/components/ui/page-header';
import { LoadingState } from '@/components/ui/loading-state';
import { TransactionUpdateRequestIndicator } from '@/components/features/transaction/TransactionUpdateRequestIndicator';

export default function EditTransactionPage() {
  const router = useRouter();
  const { id, slug } = router.query;
  const { companyId } = useCompany();
  const safeCompanyId = companyId || '1';
  const basePath = slug ? `/dashboard/${slug}/transaksi/arus-transaksi` : '/transaksi/arus-transaksi';

  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [isFetching, setIsFetching] = useState(true);

  const updateMutation = useUpdateTransaction(safeCompanyId);
  const isLocked = Boolean(transaction?.is_lock || transaction?.isLock);
  const hasUpdateRequest = Boolean(transaction?.has_update_request || transaction?.hasUpdateRequest);

  // Fetch Data Manually or via Query
  // Since we're in 'pages' dir, standard way is useEffect or getServerSideProps.
  // We stick to client fetch compatible with previous patterns.
  useEffect(() => {
    if (!id) return;

    const load = async () => {
      try {
        const data = await getTransactionById(id as string);
        if (!data) {
          toast.error('Transaksi tidak ditemukan');
          router.push(basePath);
          return;
        }
        setTransaction(data);
      } catch {
        toast.error('Gagal mendapatkan data');
      } finally {
        setIsFetching(false);
      }
    };

    load();
  }, [id, router, basePath]);

  const handleSubmit = async (values: TransactionFormValues) => {
    if (!id || isLocked) {
      if (isLocked) {
        toast.error('Data transaksi terkunci dan tidak dapat diubah');
      }
      return;
    }

    try {
      await updateMutation.mutateAsync({
        id: id as string,
        payload: {
          companyId: safeCompanyId,
          unitTransactionId: values.unitTransactionId ?? null,
          date: values.date,
          name: values.name,
          description: values.description ?? '',
          debitUSD: values.debitUSD ?? 0,
          creditUSD: values.creditUSD ?? 0,
          debitIDR: values.debitIDR ?? 0,
          creditIDR: values.creditIDR ?? 0,
          debitCash: values.debitCash ?? 0,
          creditCash: values.creditCash ?? 0,
          transactionProof: values.transactionProof ?? null,
        },
      });
      toast.success('Transaksi berhasil diperbarui');
      router.push(basePath);
    } catch {
      toast.error('Gagal memperbarui transaksi');
    }
  };

  if (isFetching) {
    return (
      <DashboardLayout>
        <LoadingState variant="page" />
      </DashboardLayout>
    );
  }

  if (!transaction) return null;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: 'Arus Transaksi', onClick: () => router.push(basePath) },
            { label: isLocked ? 'Detail Transaksi' : 'Edit Transaksi' }
          ]}
          title={isLocked ? 'Detail Transaksi' : 'Edit Transaksi'}
          subtitle={
            isLocked ? (
              <div className="flex flex-wrap items-center gap-2">
                <span>Detail arus transaksi operasional</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                  <Lock className="h-3 w-3" /> Terkunci
                </span>
                {hasUpdateRequest && <TransactionUpdateRequestIndicator variant="badge" />}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span>Ubah detail transaksi yang sudah ada</span>
                {hasUpdateRequest && <TransactionUpdateRequestIndicator variant="badge" />}
              </div>
            )
          }
          onBack={() => router.push(basePath)}
        />

        <div className="rounded-md border bg-white p-6 md:p-8">
          <TransactionForm
            defaultValues={{
              ...transaction,
            }}
            onSubmit={handleSubmit}
            onCancel={() => router.push(basePath)}
            isBusy={updateMutation.isPending}
            isLocked={isLocked}
            hasUpdateRequest={hasUpdateRequest}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}
