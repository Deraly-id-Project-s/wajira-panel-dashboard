import { KasHarianListView } from '@/components/features/kas-harian/KasHarianListView';

export default function RefundBeliPage() {
  return (
    <KasHarianListView
      headTitle="Data Refund Pembelian - Wajira Dashboard"
      title="Data Refund Pembelian"
      subtitle="Kelola arus transaksi refund pembelian"
      searchAriaLabel="Cari transaksi refund pembelian"
      errorLabel="Gagal memuat data refund pembelian"
      exportSuccessMessage="Data refund pembelian berhasil diexport"
      exportErrorMessage="Gagal export data refund pembelian"
      defaultFilters={{ transaction_of: 'purchase_refund' }}
    />
  );
}
