import { Hutang } from '@/@types/hutang.types';
import { MoreVertical, Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/router';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { SearchPagination } from '@/components/ui/search-pagination';
import { useTableSort } from '@/hooks/useTableSort';
import { SortableHeader } from '@/components/ui/sortable-header';
import { formatCurrency } from '@/lib/utils/currency';

interface Props {
  data: Hutang[];
}

export default function HutangTable({ data }: Props) {
  const [search, setSearch] = useState('');
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const router = useRouter();
  const { slug } = router.query;

  // FILTERING
  const filteredData = data.filter((item) => item.noPembelian.toLowerCase().includes(search.toLowerCase()) || item.namaSupplier.toLowerCase().includes(search.toLowerCase()));

  const { sortedData, sortKey, sortOrder, handleSort } = useTableSort({
    data: filteredData,
  });

  // PAGINATION
  const totalItems = sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedData = sortedData.slice(startIndex, startIndex + itemsPerPage);

  return (
    <SearchPagination
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        setCurrentPage(1);
      }}
      searchPlaceholder="Search here"
      page={currentPage}
      perPage={itemsPerPage}
      total={totalItems}
      lastPage={totalPages}
      onPageChange={setCurrentPage}
      onPerPageChange={(val) => {
        setItemsPerPage(val);
        setCurrentPage(1);
      }}
    >
      <div className="bg-white rounded-md border border-gray-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50/50 uppercase text-sm font-semibold text-gray-900 leading-normal">
            <tr className="border-b border-gray-200">
              <th className="px-4 py-3 text-left">NO</th>
              <th className="py-2 text-left">
                <SortableHeader title="NO PEMBELIAN" sortKey="noPembelian" currentSortKey={sortKey as string} sortOrder={sortOrder} onSort={handleSort} className="text-gray-900" />
              </th>
              <th className="py-2 text-left">
                <SortableHeader title="TANGGAL" sortKey="tanggal" currentSortKey={sortKey as string} sortOrder={sortOrder} onSort={handleSort} className="text-gray-900" />
              </th>
              <th className="py-2 text-left">
                <SortableHeader title="NAMA SUPPLIER" sortKey="namaSupplier" currentSortKey={sortKey as string} sortOrder={sortOrder} onSort={handleSort} className="text-gray-900" />
              </th>
              <th className="py-2 text-right">
                <SortableHeader title="TOTAL BELI" sortKey="totalBeli" currentSortKey={sortKey as string} sortOrder={sortOrder} onSort={handleSort} className="text-gray-900 justify-end w-full" />
              </th>
              <th className="py-2 text-right">
                <SortableHeader title="TOTAL BAYAR" sortKey="totalBayar" currentSortKey={sortKey as string} sortOrder={sortOrder} onSort={handleSort} className="text-gray-900 justify-end w-full" />
              </th>
              <th className="py-2 text-right">
                <SortableHeader title="AMOUNT HUTANG" sortKey="amountHutang" currentSortKey={sortKey as string} sortOrder={sortOrder} onSort={handleSort} className="text-gray-900 justify-end w-full" />
              </th>
              <th className="px-4 py-3 text-center sticky right-0 bg-gray-50 z-10 border-l border-gray-200 shadow-[-4px_0_6px_-4px_rgba(0,0,0,0.05)]">ACTION</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {paginatedData.length > 0 ? (
              paginatedData.map((item, i) => (
                <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">{startIndex + i + 1}</td>
                  <td className="px-4 py-3 font-medium">{item.noPembelian}</td>
                  <td className="px-4 py-3">{item.tanggal}</td>
                  <td className="px-4 py-3">{item.namaSupplier}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(item.totalBeli)}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(item.totalBayar)}</td>
                  <td className="px-4 py-3 text-right text-red-600 font-medium">{formatCurrency(item.amountHutang)}</td>
                  <td className="px-4 py-3 text-center sticky right-0 bg-white z-10 border-l border-gray-200 shadow-[-4px_0_6px_-4px_rgba(0,0,0,0.05)]">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 p-0">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/dashboard/${slug}/finance/data-hutang/${item.id}`}>Detail</Link>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={100} className="px-4 py-16 text-center text-gray-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="rounded-full bg-slate-50 p-4 mb-2">
                      <Search className="h-8 w-8 text-slate-400" />
                    </div>
                    <p className="text-base font-semibold text-slate-900">Tidak ada data ditemukan</p>
                    <p className="text-sm text-slate-500">Belum ada data atau coba gunakan kata kunci pencarian lain.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </SearchPagination>
  );
}
