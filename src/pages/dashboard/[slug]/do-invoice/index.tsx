import * as React from 'react';
import { useRouter } from 'next/router';
import { FileText, Plus } from 'lucide-react';
import { toast } from 'sonner';
import type { DoInvoice } from '@/@types/do-invoice.types';
import { DoInvoiceTable } from '@/components/features/do-invoice/DoInvoiceTable';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useCompany } from '@/contexts/CompanyContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useDeleteDoInvoice, useDoInvoices } from '@/hooks/useDoInvoice';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import { Button } from '@/components/ui/button';
import { ConfirmationBox } from '@/components/ui/confirmation-box';
import { PageHeader } from '@/components/ui/page-header';
import { SearchPagination } from '@/components/ui/search-pagination';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getApiErrorMessage } from '@/utils/apiErrorHandler';

export default function DoInvoiceListPage() {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';
  const { companyId } = useCompany();
  const { hasPermission } = usePermissionGuard();
  const canCreate = hasPermission('transaction:create');
  const canEdit = hasPermission('transaction:edit');
  const canDelete = hasPermission('transaction:delete');

  const [searchInput, setSearchInput] = React.useState('');
  const search = useDebouncedValue(searchInput.trim(), 350);
  const [page, setPage] = React.useState(1);
  const [perPage, setPerPage] = React.useState(25);
  const [paidFilter, setPaidFilter] = React.useState<'all' | 'paid' | 'unpaid'>('all');
  const [deleteTarget, setDeleteTarget] = React.useState<DoInvoice | null>(null);

  React.useEffect(() => setPage(1), [search, paidFilter]);

  const listQuery = useDoInvoices({
    page,
    perPage,
    search,
    order_by: 'created_at',
    order_sort: 'desc',
    company_id: companyId ?? undefined,
    is_paid: paidFilter === 'all' ? undefined : paidFilter === 'paid',
    enabled: Boolean(companyId),
  });
  const deleteMutation = useDeleteDoInvoice();
  const data = listQuery.data?.data ?? [];
  const detailHref = React.useCallback((invoice: { id: number; uuid?: string }) =>
    `/dashboard/${slug}/do-invoice/detail/${encodeURIComponent(String(invoice.uuid || invoice.id))}`, [slug]);
  const editHref = React.useCallback((invoice: { id: number; uuid?: string }) =>
    `/dashboard/${slug}/do-invoice/edit/${encodeURIComponent(String(invoice.uuid || invoice.id))}`, [slug]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.uuid || deleteTarget.id);
      toast.success(`DO Invoice ${deleteTarget.code} berhasil dihapus.`);
      setDeleteTarget(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="DO Invoice"
          subtitle="Kelola invoice, billing, pembayaran, dan dokumen cetak hasil order list."
          actions={
            canCreate ? (
              <Button type="button" onClick={() => void router.push(`/dashboard/${slug}/do-invoice/create`)}>
                <Plus className="h-4 w-4 mr-1.5" />
                Tambah DO Invoice
              </Button>
            ) : undefined
          }
        />
        <SearchPagination
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Cari kode invoice, order, atau customer..."
          searchAriaLabel="Cari DO invoice"
          page={page}
          perPage={perPage}
          total={listQuery.data?.meta.total}
          lastPage={listQuery.data?.meta.lastPage}
          onPageChange={setPage}
          onPerPageChange={(value) => { setPerPage(value); setPage(1); }}
          filters={
            <Select value={paidFilter} onValueChange={(value) => setPaidFilter(value as typeof paidFilter)}>
              <SelectTrigger className="w-full bg-white sm:w-[170px]" aria-label="Filter status pembayaran"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">Semua Status</SelectItem><SelectItem value="unpaid">Belum Lunas</SelectItem><SelectItem value="paid">Lunas</SelectItem></SelectContent>
            </Select>
          }
          actions={listQuery.isFetching ? <span className="text-xs text-slate-400">Memperbarui data...</span> : undefined}
        >
          {listQuery.isError ? (
            <div className="rounded-md border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700"><FileText className="mx-auto mb-2 h-6 w-6" />Gagal memuat DO invoice.</div>
          ) : (
            <DoInvoiceTable
              data={data}
              isLoading={!listQuery.data}
              detailHref={detailHref}
              canEdit={canEdit}
              canDelete={canDelete}
              onDetail={(invoice) => void router.push(detailHref(invoice))}
              onEdit={(invoice) => void router.push(editHref(invoice))}
              onDelete={(invoice) => setDeleteTarget(invoice)}
            />
          )}
        </SearchPagination>

        <ConfirmationBox
          open={deleteTarget !== null}
          onOpenChange={(open) => !open && setDeleteTarget(null)}
          title="Konfirmasi Hapus DO Invoice"
          description={`Apakah Anda yakin ingin menghapus DO Invoice ${deleteTarget?.code ?? ''}?`}
          infoTitle="Informasi Penghapusan"
          infoMessage="Menghapus DO Invoice akan menghapus relasi ke DO Order List terkait dan mengembalikan status DO Order List tersebut agar dapat ditagihkan kembali."
          infoVariant="warning"
          confirmLabel="Ya, Hapus"
          confirmVariant="destructive"
          isLoading={deleteMutation.isPending}
          onConfirm={handleConfirmDelete}
        />
      </div>
    </DashboardLayout>
  );
}
