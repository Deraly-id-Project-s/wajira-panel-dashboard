import { KasHarianListView } from '@/components/features/kas-harian/KasHarianListView';

export default function RefundJualPage() {
  return (
    <KasHarianListView
      headTitle="Data Refund Penjualan - Wajira Dashboard"
      title="Data Refund Penjualan"
      subtitle="Kelola arus transaksi refund penjualan"
      searchAriaLabel="Cari transaksi refund penjualan"
      errorLabel="Gagal memuat data refund penjualan"
      exportSuccessMessage="Data refund penjualan berhasil diexport"
      exportErrorMessage="Gagal export data refund penjualan"
      defaultFilters={{ transaction_of: 'sales_refund' }}
    />
  );
}
