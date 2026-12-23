'use client';
// Force HMR update

import { useRouter } from 'next/router';

import { toast } from 'sonner';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import TransactionForm from '@/components/features/transaction/TransactionForm';
import { buildTransactionRequestPayload } from '@/components/features/transaction/transaction-form.utils';
import { getApiErrorMessage } from '@/utils/apiErrorHandler';
import { useCreateTransaction } from '@/hooks/useTransaction';
import { useCompany } from '@/contexts/CompanyContext';
import { TransactionFormValues } from '@/scheme/transaction.schema';
import { PageHeader } from '@/components/ui/page-header';

export default function CreateTransactionPage() {
  const router = useRouter();
  const { slug } = router.query;
  const { companyId } = useCompany();
  const safeCompanyId = companyId || '1';
  const basePath = slug ? `/dashboard/${slug}/transaksi/arus-transaksi` : '/transaksi/arus-transaksi';

  const createMutation = useCreateTransaction(safeCompanyId);

  const handleSubmit = async (data: TransactionFormValues) => {
    try {
      await createMutation.mutateAsync(buildTransactionRequestPayload(data, safeCompanyId));

      toast.success('Transaksi berhasil ditambahkan');
      router.push(basePath);
    } catch (error) {
      toast.error(getApiErrorMessage(error) || 'Gagal menambahkan transaksi');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: 'Arus Transaksi', onClick: () => router.push(basePath) },
            { label: 'Tambah Transaksi' }
          ]}
          title="Tambahkan Transaksi"
          subtitle="Masukkan detail transaksi operasional baru"
          onBack={() => router.push(basePath)}
        />

        <div className="rounded-md border bg-white p-6 md:p-8">
          <TransactionForm
            onSubmit={handleSubmit}
            onCancel={() => router.push(basePath)}
            isBusy={createMutation.isPending}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}
