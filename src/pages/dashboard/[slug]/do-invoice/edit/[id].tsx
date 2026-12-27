import * as React from 'react';
import { useRouter } from 'next/router';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingState } from '@/components/ui/loading-state';
import { Button } from '@/components/ui/button';
import { DoInvoiceForm } from '@/components/features/do-invoice/DoInvoiceForm';
import { useDoInvoiceDetail } from '@/hooks/useDoInvoice';

export default function EditDoInvoicePage() {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';
  const id = router.isReady && typeof router.query.id === 'string' ? router.query.id : '';
  const detailQuery = useDoInvoiceDetail(id || null);

  if (!router.isReady || detailQuery.isLoading) {
    return (
      <DashboardLayout>
        <LoadingState variant="page" />
      </DashboardLayout>
    );
  }

  if (!detailQuery.data) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <p className="text-sm text-slate-500">Data DO invoice tidak ditemukan.</p>
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() => void router.push(`/dashboard/${slug}/do-invoice`)}
          >
            Kembali ke Daftar
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  return <DoInvoiceForm mode="edit" initialData={detailQuery.data} />;
}
