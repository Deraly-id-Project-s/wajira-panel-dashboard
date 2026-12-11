import { KasHarianListView } from '@/components/features/kas-harian/KasHarianListView';

export default function DataPiutangPage() {
  return (
    <KasHarianListView
      headTitle="Data Piutang - Wajira Dashboard"
      title="Data Piutang"
      subtitle="Kelola data piutang perusahaan"
      searchAriaLabel="Cari data piutang"
      errorLabel="Gagal memuat data piutang"
      exportSuccessMessage="Data piutang berhasil diexport"
      exportErrorMessage="Gagal export data piutang"
      defaultFilters={{ is_paid: false, transaction_type: 'credit' }}
    />
  );
}
