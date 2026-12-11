import { KasHarianListView } from '@/components/features/kas-harian/KasHarianListView';

export default function DataHutangPage() {
  return (
    <KasHarianListView
      headTitle="Data Hutang - Wajira Dashboard"
      title="Data Hutang"
      subtitle="Kelola data hutang perusahaan"
      searchAriaLabel="Cari data hutang"
      errorLabel="Gagal memuat data hutang"
      exportSuccessMessage="Data hutang berhasil diexport"
      exportErrorMessage="Gagal export data hutang"
      defaultFilters={{ is_paid: false, transaction_type: 'debet' }}
    />
  );
}
