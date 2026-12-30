import { useState } from "react"
import { PiutangPayment } from "@/@types/piutang.types"
import { useTableSort } from "@/hooks/useTableSort"
import { SortableHeader } from "@/components/ui/sortable-header"
import { SearchPagination } from "@/components/ui/search-pagination"
import { formatCurrency } from "@/lib/utils/currency"

interface Props {
    data: PiutangPayment[]
}

export default function PiutangPaymentTable({ data }: Props) {
    const [page, setPage] = useState(1)
    const [perPage, setPerPage] = useState(25)

    const { sortedData, sortKey, sortOrder, handleSort } = useTableSort({
        data,
    })

    const totalCount = sortedData.length
    const lastPage = Math.max(1, Math.ceil(totalCount / perPage))
    const paginatedData = sortedData.slice((page - 1) * perPage, page * perPage)

    const total = sortedData.reduce(
        (acc, curr) => acc + curr.jumlahBayar,
        0
    )

    return (
        <SearchPagination
            page={page}
            perPage={perPage}
            total={totalCount}
            lastPage={lastPage}
            onPageChange={setPage}
            onPerPageChange={(val) => {
                setPerPage(val)
                setPage(1)
            }}
        >
            <div className="bg-[#f8fafc] rounded-md border border-gray-200 overflow-hidden">
                <table className="w-full text-sm">
                    <thead className="bg-[#f1f5f9] text-xs uppercase font-semibold text-gray-600">
                        <tr>
                            <th className="px-6 py-4 text-left">No</th>
                            <th className="py-2 text-left">
                                <SortableHeader title="KODE BAYAR" sortKey="kodeBayar" currentSortKey={sortKey as string} sortOrder={sortOrder} onSort={handleSort} className="text-gray-600 justify-start w-full px-6" />
                            </th>
                            <th className="py-2 text-left">
                                <SortableHeader title="TANGGAL" sortKey="tanggal" currentSortKey={sortKey as string} sortOrder={sortOrder} onSort={handleSort} className="text-gray-600 justify-start w-full px-6" />
                            </th>
                            <th className="py-2 text-left">
                                <SortableHeader title="KAS KELUAR" sortKey="kasMasuk" currentSortKey={sortKey as string} sortOrder={sortOrder} onSort={handleSort} className="text-gray-600 justify-start w-full px-6" />
                            </th>
                            <th className="py-2 text-right">
                                <SortableHeader title="JUMLAH BAYAR" sortKey="jumlahBayar" currentSortKey={sortKey as string} sortOrder={sortOrder} onSort={handleSort} className="text-gray-600 justify-end w-full px-6" />
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 bg-white">
                        {paginatedData.map((item, index) => (
                            <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                                <td className="px-6 py-4">{(page - 1) * perPage + index + 1}</td>
                                <td className="px-6 py-4 font-medium text-gray-900">{item.kodeBayar}</td>
                                <td className="px-6 py-4 text-gray-600">{item.tanggal}</td>
                                <td className="px-6 py-4 text-gray-600">{item.kasMasuk}</td>
                                <td className="px-6 py-4 text-right font-medium text-gray-900">
                                    {formatCurrency(item.jumlahBayar)}
                                </td>
                            </tr>
                        ))}
                    </tbody>

                    <tfoot className="bg-[#f8fafc] border-t border-gray-200">
                        <tr>
                            <td colSpan={4} className="px-6 py-4 text-right font-bold text-gray-700">
                                Sub Total
                            </td>
                            <td className="px-6 py-4 text-right font-bold text-gray-900">
                                {formatCurrency(total)}
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </SearchPagination>
    )
}
