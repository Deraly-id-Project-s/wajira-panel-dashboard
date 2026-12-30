import { useState } from "react"
import { HutangPayment } from "@/@types/hutang.types"
import { useTableSort } from "@/hooks/useTableSort"
import { SortableHeader } from "@/components/ui/sortable-header"
import { SearchPagination } from "@/components/ui/search-pagination"
import { formatCurrency } from "@/lib/utils/currency"

interface Props {
    data: HutangPayment[]
}

export default function HutangPaymentTable({
    data,
}: Props) {
    const [page, setPage] = useState(1)
    const [perPage, setPerPage] = useState(25)

    const { sortedData, sortKey, sortOrder, handleSort } = useTableSort({
        data,
    })

    const total = sortedData.length
    const lastPage = Math.max(1, Math.ceil(total / perPage))
    const paginatedData = sortedData.slice((page - 1) * perPage, page * perPage)

    const subtotal = sortedData.reduce(
        (acc, item) => acc + item.jumlahBayar,
        0
    )

    return (
        <SearchPagination
            page={page}
            perPage={perPage}
            total={total}
            lastPage={lastPage}
            onPageChange={setPage}
            onPerPageChange={(val) => {
                setPerPage(val)
                setPage(1)
            }}
        >
            {/* TABLE */}
            <div className="bg-white rounded-md border border-gray-200 overflow-hidden">
                <table className="w-full text-sm">
                    <thead className="bg-gray-50/50 uppercase text-sm font-semibold text-gray-900 leading-normal">
                        <tr className="border-b border-gray-200">
                            <th className="px-4 py-3 text-left">
                                No
                            </th>
                            <th className="py-2 text-left">
                                <SortableHeader title="KODE BAYAR" sortKey="kodeBayar" currentSortKey={sortKey as string} sortOrder={sortOrder} onSort={handleSort} className="text-gray-900 justify-start w-full px-4" />
                            </th>
                            <th className="py-2 text-left">
                                <SortableHeader title="TANGGAL" sortKey="tanggal" currentSortKey={sortKey as string} sortOrder={sortOrder} onSort={handleSort} className="text-gray-900 justify-start w-full px-4" />
                            </th>
                            <th className="py-2 text-right">
                                <SortableHeader title="KAS KELUAR" sortKey="kasKeluar" currentSortKey={sortKey as string} sortOrder={sortOrder} onSort={handleSort} className="text-gray-900 justify-end w-full px-4" />
                            </th>
                            <th className="py-2 text-right">
                                <SortableHeader title="JUMLAH BAYAR" sortKey="jumlahBayar" currentSortKey={sortKey as string} sortOrder={sortOrder} onSort={handleSort} className="text-gray-900 justify-end w-full px-4" />
                            </th>
                        </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                        {paginatedData.map((item, index) => (
                            <tr
                                key={item.id}
                                className="hover:bg-gray-50 transition-colors"
                            >
                                <td className="px-4 py-3">
                                    {(page - 1) * perPage + index + 1}
                                </td>
                                <td className="px-4 py-3">
                                    {item.kodeBayar}
                                </td>
                                <td className="px-4 py-3">
                                    {item.tanggal}
                                </td>
                                <td className="px-4 py-3 text-right">
                                    {formatCurrency(item.kasKeluar)}
                                </td>
                                <td className="px-4 py-3 text-right">
                                    {formatCurrency(item.jumlahBayar)}
                                </td>
                            </tr>
                        ))}

                        {/* SUBTOTAL ROW */}
                        <tr className="bg-gray-50/80 font-semibold border-t border-gray-200">
                            <td
                                colSpan={4}
                                className="px-4 py-4 text-right text-gray-900"
                            >
                                Sub Total
                            </td>
                            <td className="px-4 py-4 text-right text-gray-900 text-base">
                                {formatCurrency(subtotal)}
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </SearchPagination>
    )
}
