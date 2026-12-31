import * as React from 'react';
import { useRouter } from 'next/router';
import { FileText, ListChecks, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { DoInvoice } from '@/@types/do-invoice.types';
import type { OrderList } from '@/@types/order-list.types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { MoneyInput } from '@/components/ui/money-input';
import BaseTable, { type ColumnDef } from '@/components/ui/base-table';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { SearchableSelect, type SearchableSelectOption } from '@/components/features/vehicle-data/SearchableSelect';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import RequiredMark from '@/components/ui/required-mark';
import { useCompany } from '@/contexts/CompanyContext';
import { useOrderLists } from '@/hooks/useOrderList';
import { useCreateDoInvoice, useUpdateDoInvoice } from '@/hooks/useDoInvoice';
import { getApiErrorMessage } from '@/utils/apiErrorHandler';

interface SelectedOrderListRow {
  id: number;
  doOrderlistId: number;
  code: string;
  customerName: string;
  billInvoice: number;
  hasPpn: boolean;
}

interface DoInvoiceFormProps {
  mode: 'create' | 'edit';
  initialData?: DoInvoice | null;
}

const PPN_RATE = 0.011;

const toInputDate = (value?: string | null): string => {
  if (!value) return new Date().toISOString().slice(0, 10);
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10);
  return parsed.toISOString().slice(0, 10);
};

export function DoInvoiceForm({ mode, initialData }: DoInvoiceFormProps) {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';
  const { companyId } = useCompany();

  const listPath = slug ? `/dashboard/${slug}/do-invoice` : '/do-invoice';

  const [date, setDate] = React.useState<string>(() => toInputDate(initialData?.date));
  const [subject, setSubject] = React.useState<string>(initialData?.subject ?? '');
  const [description, setDescription] = React.useState<string>(initialData?.description ?? '');
  const [letterContent, setLetterContent] = React.useState<string>(initialData?.letterContent ?? '');
  const [otherFee, setOtherFee] = React.useState<number>(Number(initialData?.otherFee ?? 0));
  const [additionalFee, setAdditionalFee] = React.useState<number>(Number(initialData?.additionalFee ?? 0));
  const [selectedOrders, setSelectedOrders] = React.useState<SelectedOrderListRow[]>([]);
  const [pickerValue, setPickerValue] = React.useState<string>('');

  const createMutation = useCreateDoInvoice();
  const updateMutation = useUpdateDoInvoice(initialData?.id ?? 0);
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const orderListQuery = useOrderLists({
    page: 1,
    perPage: 100,
    company_id: companyId ?? undefined,
    enabled: Boolean(companyId),
  });

  React.useEffect(() => {
    if (mode === 'edit' && initialData) {
      setDate(toInputDate(initialData.date));
      setSubject(initialData.subject ?? '');
      setDescription(initialData.description ?? '');
      setLetterContent(initialData.letterContent ?? '');
      setOtherFee(Number(initialData.otherFee ?? 0));
      setAdditionalFee(Number(initialData.additionalFee ?? 0));

      const sourceOrders = initialData.orderLists?.length
        ? initialData.orderLists
        : initialData.orderList
          ? [initialData.orderList]
          : [];
      setSelectedOrders(
        sourceOrders.map((ol) => ({
          id: Number(ol.id),
          doOrderlistId: Number(ol.id),
          code: ol.code || `OL #${ol.id}`,
          customerName: ol.customer?.name || '-',
          billInvoice: Number(ol.billInvoice ?? 0),
          hasPpn: Boolean(ol.hasPpn ?? ol.pivot?.hasPpn),
        })),
      );
    }
  }, [mode, initialData]);

  const initialOrderIds = React.useMemo(
    () =>
      new Set(
        (initialData?.orderLists ?? (initialData?.orderList ? [initialData.orderList] : []))
          .map((ol) => Number(ol.id)),
      ),
    [initialData],
  );

  const selectedIdsSet = React.useMemo(
    () => new Set(selectedOrders.map((item) => item.doOrderlistId)),
    [selectedOrders],
  );

  const availableOrderLists = React.useMemo<OrderList[]>(() => {
    const records = orderListQuery.data?.data ?? [];
    return records.filter((ol) => {
      const id = Number(ol.id);
      if (selectedIdsSet.has(id)) return false;
      if (ol.status !== 'done') return false;
      if (ol.isHasInvoice && !initialOrderIds.has(id)) return false;
      return true;
    });
  }, [orderListQuery.data?.data, selectedIdsSet, initialOrderIds]);

  const resolveOrderCustomerName = (ol: OrderList) => {
    const routeCustomers = Array.from(
      new Set(
        (ol.tarifs ?? [])
          .map((t) => t.customer?.name)
          .filter((name): name is string => Boolean(name)),
      ),
    );
    return routeCustomers.join(', ') || ol.customer?.name || '-';
  };

  const orderOptions = React.useMemo<SearchableSelectOption[]>(
    () =>
      availableOrderLists.map((ol) => ({
        value: String(ol.id),
        label: `${ol.code} — ${resolveOrderCustomerName(ol)}`,
        subtitle: `Tagihan: ${currenciesFormat('idr', Number(ol.billInvoice ?? 0))}`,
      })),
    [availableOrderLists],
  );

  const handleAddOrderList = (orderIdStr?: string) => {
    const targetId = Number(orderIdStr ?? pickerValue);
    if (!targetId) return;
    const matched = availableOrderLists.find((ol) => Number(ol.id) === targetId);
    if (!matched) return;

    setSelectedOrders((prev) => [
      ...prev,
      {
        id: Number(matched.id),
        doOrderlistId: Number(matched.id),
        code: matched.code || `OL #${matched.id}`,
        customerName: resolveOrderCustomerName(matched),
        billInvoice: Number(matched.billInvoice ?? 0),
        hasPpn: false,
      },
    ]);
    setPickerValue('');
  };

  const handleTogglePpn = (doOrderlistId: number, nextValue: boolean) => {
    setSelectedOrders((prev) =>
      prev.map((row) =>
        row.doOrderlistId === doOrderlistId ? { ...row, hasPpn: nextValue } : row,
      ),
    );
  };

  const handleRemoveOrderList = React.useCallback((doOrderlistId: number) => {
    setSelectedOrders((prev) => prev.filter((row) => row.doOrderlistId !== doOrderlistId));
  }, []);

  const orderListColumns = React.useMemo<ColumnDef<SelectedOrderListRow>[]>(
    () => [
      {
        header: 'Kode Order List',
        accessorKey: 'code',
         alignment: 'left',
        cell: (row) => <span className="font-semibold text-slate-900">{row.code}</span>,
      },
      {
        header: 'Customer',
         alignment: 'left',
        accessorKey: 'customerName',
        cell: (row) => <span className="text-slate-700">{row.customerName}</span>,
      },
      {
        header: 'Bill Invoice',
        accessorKey: 'billInvoice',
        alignment: 'left',
        cell: (row) => <span className="font-medium">{currenciesFormat('idr', row.billInvoice)}</span>,
      },
      {
        header: 'PPN (1.1%)',
        alignment: 'left',
        cell: (row) => (
          <div className="inline-flex items-center justify-center">
            <Checkbox
              checked={row.hasPpn}
              onCheckedChange={(checked) => handleTogglePpn(row.doOrderlistId, Boolean(checked))}
              aria-label={`PPN untuk ${row.code}`}
            />
          </div>
        ),
      },
      {
        header: 'Nominal PPN',
        alignment: 'left',
        cell: (row) => {
          const ppnNominal = row.hasPpn ? Math.round(row.billInvoice * PPN_RATE) : 0;
          return <span className="text-slate-700">{currenciesFormat('idr', ppnNominal)}</span>;
        },
      },
      {
        header: 'Total',
        alignment: 'left',
        cell: (row) => {
          const ppnNominal = row.hasPpn ? Math.round(row.billInvoice * PPN_RATE) : 0;
          return (
            <span className="font-semibold text-slate-900">
              {currenciesFormat('idr', row.billInvoice + ppnNominal)}
            </span>
          );
        },
      },
      {
        header: 'Aksi',
        alignment: 'left',
        sticky: 'right',
        cell: (row) => (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            onClick={() => handleRemoveOrderList(row.doOrderlistId)}
            aria-label={`Hapus ${row.code}`}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        ),
      },
    ],
    [handleRemoveOrderList],
  );

  const totals = React.useMemo(() => {
    const totalOrderListAmount = selectedOrders.reduce((sum, row) => sum + Number(row.billInvoice || 0), 0);
    const totalPpnAmount = selectedOrders.reduce(
      (sum, row) => sum + (row.hasPpn ? Math.round(Number(row.billInvoice || 0) * PPN_RATE) : 0),
      0,
    );
    const totalDppAmount = totalOrderListAmount + Number(otherFee || 0) + Number(additionalFee || 0);
    const grandTotal = totalDppAmount + totalPpnAmount;

    return {
      totalOrderListAmount,
      totalPpnAmount,
      totalDppAmount,
      grandTotal,
    };
  }, [selectedOrders, otherFee, additionalFee]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!date) {
      toast.error('Tanggal invoice wajib diisi.');
      return;
    }

    if (selectedOrders.length === 0) {
      toast.error('Minimal satu DO Order List harus dipilih.');
      return;
    }

    const payload = {
      order_lists: selectedOrders.map((row) => ({
        do_orderlist_id: row.doOrderlistId,
        has_ppn: row.hasPpn,
      })),
      date,
      subject: subject.trim() || undefined,
      letter_content: letterContent.trim() || undefined,
      description: description.trim() || undefined,
      other_fee: Number(otherFee || 0),
      additional_fee: Number(additionalFee || 0),
      company_id: companyId ?? undefined,
    };

    try {
      if (mode === 'create') {
        const created = await createMutation.mutateAsync(payload);
        toast.success('DO Invoice berhasil dibuat.');
        const targetId = created.uuid || created.id;
        void router.push(targetId ? `${listPath}/detail/${encodeURIComponent(String(targetId))}` : listPath);
      } else if (initialData) {
        await updateMutation.mutateAsync(payload);
        toast.success('DO Invoice berhasil diperbarui.');
        const targetId = initialData.uuid || initialData.id;
        void router.push(`${listPath}/detail/${encodeURIComponent(String(targetId))}`);
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 pb-10">
        <PageHeader
          breadcrumbs={[
            { label: 'DO Invoice', onClick: () => void router.push(listPath) },
            { label: mode === 'create' ? 'Tambah DO Invoice' : 'Edit DO Invoice' },
          ]}
          title={mode === 'create' ? 'Tambah DO Invoice' : `Edit DO Invoice — ${initialData?.code ?? ''}`}
          onBack={() => void router.push(listPath)}
          subtitle="Gabungkan satu atau lebih DO Order List ke dalam satu tagihan DO Invoice."
        />

        <form onSubmit={handleSubmit} className="space-y-6">
          <CollapsibleBox
            title="Informasi Invoice"
            description="Lengkapi tanggal, perihal, biaya tambahan, dan keterangan surat."
            icon={FileText}
            defaultExpanded
          >
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="space-y-2">
                  <Label htmlFor="do-invoice-date">
                    Tanggal Invoice <RequiredMark />
                  </Label>
                  <Input
                    id="do-invoice-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="do-invoice-subject">Perihal / Subjek</Label>
                  <Input
                    id="do-invoice-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Contoh: Invoice Pengiriman Desember"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="do-invoice-other-fee">Biaya Lain (IDR)</Label>
                  <MoneyInput
                    id="do-invoice-other-fee"
                    value={otherFee}
                    onChangeValue={(val) => setOtherFee(Number(val || 0))}
                    placeholder="0"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="do-invoice-additional-fee">Biaya Tambahan (IDR)</Label>
                  <MoneyInput
                    id="do-invoice-additional-fee"
                    value={additionalFee}
                    onChangeValue={(val) => setAdditionalFee(Number(val || 0))}
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label htmlFor="do-invoice-description">Keterangan</Label>
                  <Textarea
                    id="do-invoice-description"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Catatan internal atau ringkasan tagihan..."
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="do-invoice-letter-content">Isi Surat Pengantar</Label>
                  <Textarea
                    id="do-invoice-letter-content"
                    rows={3}
                    value={letterContent}
                    onChange={(e) => setLetterContent(e.target.value)}
                    placeholder="Konten pengantar yang tampil pada dokumen cetak invoice..."
                  />
                </div>
              </div>
            </div>
          </CollapsibleBox>

          <CollapsibleBox
            title="Daftar DO Order List"
            description="Pilih satu atau lebih DO Order List yang belum memiliki invoice dan atur PPN (1.1%) per order list."
            icon={ListChecks}
            defaultExpanded
            actions={
              <div className="flex items-center gap-2 w-full sm:w-auto sm:min-w-[360px]">
                <div className="flex-1">
                  <SearchableSelect
                    value={pickerValue}
                    onChange={(val) => {
                      setPickerValue(val);
                      if (val) handleAddOrderList(val);
                    }}
                    options={orderOptions}
                    placeholder={orderListQuery.isLoading ? 'Memuat order list...' : 'Pilih & tambah DO Order List...'}
                    searchPlaceholder="Cari kode order list atau customer..."
                    className="bg-white"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleAddOrderList()}
                  disabled={!pickerValue}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Tambah
                </Button>
              </div>
            }
          >
            <div className="space-y-5">
              <BaseTable<SelectedOrderListRow>
                data={selectedOrders}
                columns={orderListColumns}
                showColumnVisibility={false}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 rounded-md border border-slate-200 bg-slate-50/60 p-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Total Order List</p>
                  <p className="font-semibold text-slate-900">{currenciesFormat('idr', totals.totalOrderListAmount)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Biaya Lain + Tambahan</p>
                  <p className="font-semibold text-slate-900">
                    {currenciesFormat('idr', Number(otherFee || 0) + Number(additionalFee || 0))}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Total DPP</p>
                  <p className="font-semibold text-slate-900">{currenciesFormat('idr', totals.totalDppAmount)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Total PPN (1.1%)</p>
                  <p className="font-semibold text-slate-900">{currenciesFormat('idr', totals.totalPpnAmount)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Grand Total Invoice</p>
                  <p className="text-base font-bold text-emerald-700">{currenciesFormat('idr', totals.grandTotal)}</p>
                </div>
              </div>
            </div>
          </CollapsibleBox>

          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => void router.push(listPath)}
              disabled={isSubmitting}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isSubmitting} loading={isSubmitting}>
              {mode === 'create' ? 'Simpan DO Invoice' : 'Simpan Perubahan'}
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
