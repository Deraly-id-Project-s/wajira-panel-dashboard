"use client";

import { useState, useMemo } from 'react';
import { useRouter } from 'next/router';
import { Download } from 'lucide-react';

import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { SearchPagination } from '@/components/ui/search-pagination';

import { useExpeditionReportDetail } from '@/hooks/report/useExpeditionReport';
import { formatMoney } from '@/lib/utils/format';

export default function LaporanSuratJalanDetailPage() {
  const router = useRouter();
  const { slug, id } = router.query;

  // Search and page state
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);

  // Fetch detail data
  const { data: detailData, isLoading, isError, error } = useExpeditionReportDetail(id as string);

  // Formatting helpers
  const formatIDR = (value?: number | null) => {
    if (value === null || value === undefined || value === 0) return '-';
    return formatMoney(value, 'IDR');
  };

  // Back navigation handler
  const handleBack = () => {
    router.push(`/dashboard/${slug}/laporan/laporan-surat-jalan`);
  };

  const getRows = () => {
    if (!detailData) return [];

    const orderList = (detailData as any).order_list;
    if (!orderList) return [];

    const tarifs = orderList.tarifs;

    if (Array.isArray(tarifs) && tarifs.length > 0) {
      return tarifs.map((tarif: any, idx: number) => {
        const pivot = tarif.pivot || {};
        return {
          no: idx + 1,
          customer: orderList.customer?.name || '-',
          lokasi: pivot.delivery_destination || tarif.delivery_destination || orderList.do_delivery_destination || '-',
          loadingIn: tarif.loading_in || orderList.loading_in || '-',
          loadingOut: tarif.loading_out || orderList.loading_out || '-',
          ujDriver: pivot.uj_driver || tarif.uj_driver || orderList.uj_driver || 0,
          ujLainnya: pivot.other_fee || tarif.other_fee || orderList.uj_lainnya || orderList.other_fee || 0,
          invoice: pivot.bill_invoice || tarif.bill_invoice || orderList.bill_invoice || 0,
          invTambahan: pivot.additional_cost_fee || tarif.additional_cost_fee || orderList.inv_tambahan || orderList.additional_cost_fee || 0,
          ppn: pivot.ppn || tarif.ppn || orderList.ppn || 0,
          muatan: pivot.load_content || tarif.load_content || orderList.muatan || orderList.load_content || '-',
        };
      });
    }

    return [
      {
        no: 1,
        customer: orderList.customer?.name || '-',
        lokasi: orderList.do_delivery_destination || '-',
        loadingIn: orderList.loading_in || '-',
        loadingOut: orderList.loading_out || '-',
        ujDriver: orderList.uj_driver || 0,
        ujLainnya: orderList.uj_lainnya || orderList.other_fee || 0,
        invoice: orderList.bill_invoice || 0,
        invTambahan: orderList.inv_tambahan || orderList.additional_cost_fee || 0,
        ppn: orderList.ppn || 0,
        muatan: orderList.muatan || orderList.load_content || '-',
      }
    ];
  };

  const rows = getRows();

  // Search filtering
  const filteredRows = rows.filter((row: any) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      row.customer.toLowerCase().includes(term) ||
      row.lokasi.toLowerCase().includes(term) ||
      row.loadingIn.toLowerCase().includes(term) ||
      row.loadingOut.toLowerCase().includes(term) ||
      row.muatan.toLowerCase().includes(term)
    );
  });

  const columns: ColumnDef<any>[] = useMemo(() => [
    {
      header: 'NO',
      id: 'no',
      alignment: 'left',
      cell: (item) => <span className="font-medium text-slate-500 text-sm">{item.no}</span>,
    },
    {
      header: 'CUSTOMER',
      accessorKey: 'customer',
      cell: (item) => <span className="font-semibold text-gray-900 whitespace-nowrap text-sm">{item.customer}</span>,
    },
    {
      header: 'LOKASI',
      accessorKey: 'lokasi',
      cell: (item) => <span className="text-slate-600 whitespace-nowrap text-sm">{item.lokasi}</span>,
    },
    {
      header: 'LOADING IN',
      accessorKey: 'loadingIn',
      cell: (item) => <span className="text-slate-600 whitespace-nowrap text-sm">{item.loadingIn}</span>,
    },
    {
      header: 'LOADING OUT',
      accessorKey: 'loadingOut',
      cell: (item) => <span className="text-slate-600 whitespace-nowrap text-sm">{item.loadingOut}</span>,
    },
    {
      header: 'UJ DRIVER',
      accessorKey: 'ujDriver',
      cell: (item) => <span className="font-semibold text-gray-900 whitespace-nowrap text-sm">{formatIDR(item.ujDriver)}</span>,
    },
    {
      header: 'UJ LAINNYA',
      accessorKey: 'ujLainnya',
      cell: (item) => <span className="font-semibold text-gray-900 whitespace-nowrap text-sm">{formatIDR(item.ujLainnya)}</span>,
    },
    {
      header: 'INVOICE',
      accessorKey: 'invoice',
      cell: (item) => <span className="font-semibold text-gray-900 whitespace-nowrap text-sm">{formatIDR(item.invoice)}</span>,
    },
    {
      header: 'INV TAMBAHAN',
      accessorKey: 'invTambahan',
      cell: (item) => <span className="font-semibold text-gray-900 whitespace-nowrap text-sm">{formatIDR(item.invTambahan)}</span>,
    },
    {
      header: 'PPN',
      accessorKey: 'ppn',
      cell: (item) => <span className="font-semibold text-gray-900 whitespace-nowrap text-sm">{formatIDR(item.ppn)}</span>,
    },
    {
      header: 'MUATAN',
      accessorKey: 'muatan',
      cell: (item) => <span className="text-slate-600 whitespace-nowrap text-sm">{item.muatan}</span>,
    },
  ], []);

  // Client-side CSV exporter
  const handleExport = () => {
    if (!filteredRows || filteredRows.length === 0) return;

    const headers = [
      'NO',
      'CUSTOMER',
      'LOKASI',
      'LOADING IN',
      'LOADING OUT',
      'UJ DRIVER',
      'UJ LAINNYA',
      'INVOICE',
      'INV TAMBAHAN',
      'PPN',
      'MUATAN'
    ];

    const csvContent = [
      headers.join(','),
      ...filteredRows.map((row: any) => [
        row.no,
        `"${row.customer.replace(/"/g, '""')}"`,
        `"${row.lokasi.replace(/"/g, '""')}"`,
        `"${row.loadingIn.replace(/"/g, '""')}"`,
        `"${row.loadingOut.replace(/"/g, '""')}"`,
        row.ujDriver || 0,
        row.ujLainnya || 0,
        row.invoice || 0,
        row.invTambahan || 0,
        row.ppn || 0,
        `"${row.muatan.replace(/"/g, '""')}"`
      ].join(','))
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `informasi_surat_jalan_${id || 'detail'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header Section */}
        <PageHeader
          breadcrumbs={[
            { label: 'Laporan Surat Jalan', onClick: () => router.push(`/dashboard/${slug}/laporan/laporan-surat-jalan`) },
            { label: 'Detail' }
          ]}
          title="Informasi Surat Jalan"
          subtitle="Informasi lengkap mengenai surat jalan"
          onBack={handleBack}
        />

        <SearchPagination
          searchValue={searchTerm}
          onSearchChange={(val) => {
            setSearchTerm(val);
            setPage(1);
          }}
          searchPlaceholder="Search here"
          page={page}
          perPage={perPage}
          total={filteredRows.length}
          lastPage={Math.max(1, Math.ceil(filteredRows.length / perPage))}
          onPageChange={setPage}
          onPerPageChange={(val) => {
            setPerPage(val);
            setPage(1);
          }}
          actions={
            <Button onClick={handleExport} variant="outline" className="w-full sm:w-auto">
              <Download className="h-4 w-4 mr-2" /> Export
            </Button>
          }
        >
          {/* Data Table */}
          <div className="rounded-md border border-gray-200 bg-white overflow-x-auto shadow-none w-full">
            <BaseTable
              data={filteredRows.slice((page - 1) * perPage, page * perPage)}
              columns={columns}
              loading={isLoading}
            />
          </div>
        </SearchPagination>
      </div>
    </DashboardLayout>
  );
}
