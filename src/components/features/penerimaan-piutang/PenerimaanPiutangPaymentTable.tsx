import { LiabilityPaymentHistory } from "@/types/pembayaran-hutang.types"
import { useState } from "react"
import { formatCurrency } from "@/lib/utils/currency"
import BaseTable, { ColumnDef } from "@/components/ui/base-table"
import { SearchPagination } from "@/components/ui/search-pagination"

export default function PenerimaanPiutangPaymentTable({
    payments,
}: {
    payments: LiabilityPaymentHistory[]
}) {
    const [itemsPerPage, setItemsPerPage] = useState(25)
    const [currentPage, setCurrentPage] = useState(1)

    const total = payments.reduce((acc, cur) => acc + cur.cash_payment_amount + cur.bca_payment_amount, 0)

    const columns: ColumnDef<LiabilityPaymentHistory>[] = [
        {
            header: 'No',
            alignment: 'left',
            cell: (_, index) => {
                const startIndex = (currentPage - 1) * itemsPerPage;
                return <span className="text-slate-500">{startIndex + index + 1}</span>;
            },
        },
        {
            header: 'Kode Terima',
            accessorKey: 'id',
            sortable: true,
            alignment: 'left',
            cell: (item) => <span className="font-medium text-slate-900">{item.id}</span>,
        },
        {
            header: 'TANGGAL',
            accessorKey: 'payment_at',
            sortable: true,
            alignment: 'left',
            cell: (item) => <span className="text-slate-500">{item.payment_at}</span>,
        },
        {
            header: 'Kas Masuk',
            accessorKey: 'cash_payment_amount',
            sortable: true,
            alignment: 'left',
            cell: (item) => <span className="text-slate-700">{formatCurrency(item.cash_payment_amount)}</span>,
        },
        {
            header: 'Jumlah Diterima',
            accessorKey: 'total_payment',
            sortable: true,
            alignment: 'left',
            cell: (item) => (
                <span className="font-medium text-slate-900">
                    {formatCurrency((item.cash_payment_amount + item.bca_payment_amount))}
                </span>
            ),
        },
    ];

    const footer = (
        <tfoot>
            <tr className="bg-slate-50/50 border-t border-slate-200 font-semibold">
                <td colSpan={3}></td>
                <td className="px-4 py-4 text-left text-sm font-semibold text-slate-900">
                    Sub Total
                </td>
                <td className="px-4 py-4 text-center text-sm font-semibold text-slate-900">
                    {formatCurrency(total)}
                </td>
            </tr>
        </tfoot>
    );

    return (
        <SearchPagination
            page={currentPage}
            perPage={itemsPerPage}
            total={payments.length}
            lastPage={Math.max(1, Math.ceil(payments.length / itemsPerPage))}
            onPageChange={setCurrentPage}
            onPerPageChange={(val) => {
                setItemsPerPage(val);
                setCurrentPage(1);
            }}
        >
            <BaseTable
                data={payments.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)}
                columns={columns}
                footer={footer}
            />
        </SearchPagination>
    )
}
