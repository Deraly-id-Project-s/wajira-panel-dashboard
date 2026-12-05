'use client';

import { useMemo, useState, useCallback, useEffect } from 'react';
import { format } from 'date-fns';
import { Plus, Info, Trash2, Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { SearchableSelect, type SearchableSelectOption } from '@/components/ui/searchable-select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MoneyInput } from '@/components/ui/money-input';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import RequiredMark from '@/components/ui/required-mark';
import {
  useCreateBulkFinanceBilling,
  useDeleteFinanceBilling,
  useUpdateFinanceBilling,
} from '@/hooks/useFinanceBilling';
import { useAccounts } from '@/hooks/useAccount';
import { getApiErrorMessage } from '@/utils/apiErrorHandler';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { getTodayWIB } from '@/lib/utils/date';
import type { FinanceBilling, FinanceBillingBulkItemPayload } from '@/@types/finance-billing.types';
import type { KasHarian } from '@/@types/kas-harian.types';
import { LoadingState } from '@/components/ui/loading-state';
import { cn } from '@/lib/utils';

const formatAccountOptionLabel = (akun: { type?: string | null; code: string; name: string }) => {
  const rawType = (akun.type || '').toLowerCase();
  const typeLabel =
    rawType === 'credit'
      ? 'Credit'
      : rawType === 'debet' || rawType === 'debit' || !rawType
      ? 'Debit'
      : akun.type;
  return `[${typeLabel}] ${akun.code} - ${akun.name}`;
};

const resolvePaymentDate = (dateVal?: string | null): string => {
  if (!dateVal) return format(getTodayWIB(), 'yyyy-MM-dd');
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) return dateVal;
  const part = dateVal.split('T')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(part)) return part;
  try {
    return format(new Date(dateVal), 'yyyy-MM-dd');
  } catch {
    return format(getTodayWIB(), 'yyyy-MM-dd');
  }
};

interface BillingTableRow {
  tempId: string;
  id?: number;
  account_id: number;
  debit: number;
  credit: number;
  note: string;
  payment_at?: string;
  isDirty?: boolean;
}

interface Props {
  financeBillings: FinanceBilling[];
  cashFlowDetail: KasHarian;
  companyId: number;
  disabled?: boolean;
}

export default function FinanceBillingTable({
  financeBillings,
  cashFlowDetail,
  companyId,
  disabled = false,
}: Props) {
  const createBulkMutation = useCreateBulkFinanceBilling();
  const updateMutation = useUpdateFinanceBilling();
  const deleteMutation = useDeleteFinanceBilling();

  const accountQuery = useAccounts({
    page: 1,
    perPage: 1000,
    search: '',
    company_id: companyId > 0 ? companyId : undefined,
    enabled: companyId > 0,
  });

  const akunOptions = useMemo(() => accountQuery.data?.data ?? [], [accountQuery.data?.data]);

  const isFbCredit = useCallback(
    (fb: FinanceBilling) => {
      const rawType = (fb.type || '').toLowerCase().trim();
      if (rawType === 'credit') return true;
      if (rawType === 'debet' || rawType === 'debit') return false;
      const acc = akunOptions.find((a) => Number(a.id) === Number(fb.account_id));
      const accType = (fb.account?.type || acc?.type || '').toLowerCase().trim();
      return accType === 'credit';
    },
    [akunOptions]
  );

  const createEmptyRow = useCallback(
    (): BillingTableRow => ({
      tempId: `draft-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      account_id: 0,
      debit: 0,
      credit: 0,
      note: cashFlowDetail.note || '',
      isDirty: false,
    }),
    [cashFlowDetail.note]
  );

  const [rows, setRows] = useState<BillingTableRow[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FinanceBilling | null>(null);

  // Sinkronkan baris tabel agar selalu dalam format form input (baik data tersimpan maupun draf baru)
  useEffect(() => {
    const savedRows: BillingTableRow[] = financeBillings.map((fb) => {
      const creditSide = isFbCredit(fb);
      const amount = Number(fb.amount || 0);
      return {
        tempId: `saved-${fb.id}`,
        id: fb.id,
        account_id: Number(fb.account_id || 0),
        debit: creditSide ? 0 : amount,
        credit: creditSide ? amount : 0,
        note: fb.note || cashFlowDetail.note || '',
        payment_at: fb.payment_at || undefined,
        isDirty: false,
      };
    });

    setRows(savedRows.length > 0 ? savedRows : [createEmptyRow()]);
  }, [financeBillings, isFbCredit, createEmptyRow, cashFlowDetail.note]);

  const selectedAccountIds = useMemo(() => {
    const set = new Set<number>();
    rows.forEach((row) => {
      if (row.account_id > 0) set.add(Number(row.account_id));
    });
    return set;
  }, [rows]);

  const totalDebit = useMemo(
    () => rows.reduce((sum, row) => sum + Number(row.debit || 0), 0),
    [rows]
  );

  const totalCredit = useMemo(
    () => rows.reduce((sum, row) => sum + Number(row.credit || 0), 0),
    [rows]
  );

  const isBalanced = totalDebit > 0 && totalDebit === totalCredit;
  const hasAnyNominal = totalDebit > 0 || totalCredit > 0;

  const accountSelectOptions = useMemo<SearchableSelectOption[]>(
    () =>
      akunOptions.map((a) => ({
        value: String(a.id),
        label: formatAccountOptionLabel(a),
        subtitle: a.description || undefined,
      })),
    [akunOptions]
  );

  const updateRow = useCallback((tempId: string, updater: (row: BillingTableRow) => BillingTableRow) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.tempId !== tempId) return row;
        const updated = updater(row);
        return row.id ? { ...updated, isDirty: true } : updated;
      })
    );
  }, []);

  const handleAddNewRow = () => {
    setRows((prev) => [...prev, createEmptyRow()]);
  };

  const handleCopyRow = (row: BillingTableRow) => {
    const newRow: BillingTableRow = {
      tempId: `draft-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      account_id: 0,
      debit: Number(row.debit || 0),
      credit: Number(row.credit || 0),
      note: row.note || cashFlowDetail.note || '',
      isDirty: false,
    };
    setRows((prev) => [...prev, newRow]);
    toast.info('Baris jurnal berhasil disalin. Silakan pilih akun COA untuk baris baru.');
  };

  const handleRemoveRow = (row: BillingTableRow) => {
    if (row.id) {
      const savedTarget = financeBillings.find((fb) => fb.id === row.id);
      if (savedTarget) {
        setDeleteTarget(savedTarget);
        return;
      }
    }

    if (rows.length <= 1) {
      setRows([createEmptyRow()]);
      toast.info('Baris pembayaran telah dikosongkan');
      return;
    }

    setRows((prev) => prev.filter((r) => r.tempId !== row.tempId));
  };

  const handleSaveAll = async () => {
    const newRowsToCreate = rows.filter(
      (r) => !r.id && (r.account_id > 0 || r.debit > 0 || r.credit > 0)
    );
    const dirtySavedRows = rows.filter((r) => Boolean(r.id && r.isDirty));

    if (newRowsToCreate.length === 0 && dirtySavedRows.length === 0) {
      toast.info('Tidak ada baris baru atau perubahan untuk disimpan');
      return;
    }

    const rowsToValidate = [...dirtySavedRows, ...newRowsToCreate];
    for (let i = 0; i < rowsToValidate.length; i++) {
      const row = rowsToValidate[i];
      const rowNum = rows.findIndex((r) => r.tempId === row.tempId) + 1;

      if (!row.account_id) {
        toast.error(`Akun belum dipilih pada baris ke-${rowNum}`);
        return;
      }
      if (row.debit <= 0 && row.credit <= 0) {
        toast.error(`Nominal debit atau kredit harus lebih dari 0 pada baris ke-${rowNum}`);
        return;
      }
      if (row.debit > 0 && row.credit > 0) {
        toast.error(`Wajib memilih salah satu antara debit atau kredit pada baris ke-${rowNum}`);
        return;
      }
    }

    const defaultPaymentDate = resolvePaymentDate(cashFlowDetail.date);

    setIsSaving(true);
    try {
      for (const row of dirtySavedRows) {
        if (!row.id) continue;
        const isDebit = row.debit > 0;
        const amount = isDebit ? row.debit : row.credit;
        await updateMutation.mutateAsync({
          id: row.id,
          payload: {
            cash_flow_id: cashFlowDetail.id,
            account_id: row.account_id,
            type: isDebit ? 'debet' : 'credit',
            amount,
            amount_original: amount,
            payment_at: resolvePaymentDate(row.payment_at || cashFlowDetail.date),
            note: row.note || cashFlowDetail.note || '',
          },
        });
      }

      if (newRowsToCreate.length > 0) {
        const items: FinanceBillingBulkItemPayload[] = newRowsToCreate.map((row) => {
          const isDebit = row.debit > 0;
          const amount = isDebit ? row.debit : row.credit;
          return {
            account_id: row.account_id,
            type: isDebit ? 'debet' : 'credit',
            amount,
            amount_original: amount,
            payment_at: defaultPaymentDate,
            note: row.note || cashFlowDetail.note || '',
          };
        });

        await createBulkMutation.mutateAsync({
          cash_flow_id: cashFlowDetail.id,
          payment_at: defaultPaymentDate,
          items,
        });
      }

      toast.success('Data jurnal pembayaran berhasil disimpan');
    } catch (error) {
      toast.error(getApiErrorMessage(error) || 'Gagal menyimpan data jurnal');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleteMutation.isPending) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      toast.success('Pembayaran jurnal berhasil dihapus');
      setDeleteTarget(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error) || 'Gagal menghapus pembayaran');
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-4 rounded-md border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      {/* Header Info & Status Keseimbangan */}
      <div className="flex flex-col items-stretch gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">Rincian Pembayaran Jurnal</h3>
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-0.5 text-xs text-slate-600 font-medium">
              {(cashFlowDetail.unit_transaction_billing_id || cashFlowDetail.goods_transaction_billing_id) && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="cursor-help text-[#18385b] hover:text-[#102843] transition-colors flex items-center"
                      >
                        <Info className="h-3.5 w-3.5 mr-0.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" align="center" className="max-w-xs bg-slate-900 text-white rounded-md p-2 text-xs shadow-md">
                      Data Arus Transaksi Kas Harian ini terhubung dengan Administrasi
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
              <span>Ref: {cashFlowDetail.code}</span>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Seluruh nominal dicatat penuh dalam IDR. Pilih akun COA lalu tentukan nominal pada kolom Debit atau Kredit.
          </p>
        </div>

        {/* Balancing Status Badge */}
        <div className="flex items-center gap-2">
          {isBalanced ? (
            <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-emerald-700 font-semibold px-3 py-1 text-xs">
              Seimbang (Balance)
            </Badge>
          ) : hasAnyNominal ? (
            <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700 font-semibold px-3 py-1 text-xs">
              Belum Seimbang
            </Badge>
          ) : (
            <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-600 font-semibold px-3 py-1 text-xs">
              Belum Ada Entri
            </Badge>
          )}
        </div>
      </div>

      {/* Interactive Table: Semua baris (tersimpan maupun baru) tetap dalam format form input */}
      <div className="overflow-x-auto rounded-md border border-slate-200">
        <Table className="w-full text-xs">
          <TableHeader className="bg-slate-50/90 border-b border-slate-200 text-slate-700">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12 text-center font-bold">No</TableHead>
              <TableHead className="min-w-[260px] font-bold">
                Akun <RequiredMark />
              </TableHead>
              <TableHead className="min-w-[200px] text-right font-bold">
                Debit (IDR)
              </TableHead>
              <TableHead className="min-w-[200px] text-right font-bold">
                Kredit (IDR)
              </TableHead>
              <TableHead className="min-w-[200px] font-bold">Catatan</TableHead>
              <TableHead className="w-24 text-center font-bold sticky right-0 bg-slate-50">
                Aksi
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {rows.map((row, idx) => {
              const isDebitFilled = row.debit > 0;
              const isCreditFilled = row.credit > 0;
              const isDebitDisabled = disabled || isSaving || isCreditFilled;
              const isCreditDisabled = disabled || isSaving || isDebitFilled;

              return (
                <TableRow
                  key={row.tempId}
                  className={cn(
                    'hover:bg-slate-50/70 border-b border-slate-100 transition-colors',
                    row.isDirty && 'bg-amber-50/30'
                  )}
                >
                  {/* Nomor Baris */}
                  <TableCell className="text-center font-medium text-slate-500">
                    {idx + 1}
                  </TableCell>

                  {/* Pemilihan Akun */}
                  <TableCell>
                    <SearchableSelect
                      value={row.account_id ? String(row.account_id) : ''}
                      onChange={(val) =>
                        updateRow(row.tempId, (r) => ({ ...r, account_id: Number(val) }))
                      }
                      options={accountSelectOptions}
                      disabledValues={Array.from(selectedAccountIds)
                        .filter((id) => id !== row.account_id)
                        .map(String)}
                      disabledLabel="Sudah dipilih"
                      placeholder="Pilih akun..."
                      searchPlaceholder="Cari akun..."
                      emptyText="Akun tidak ditemukan."
                      loading={accountQuery.isLoading}
                      disabled={disabled || isSaving}
                      className="h-9 bg-white text-xs border-slate-200"
                    />
                  </TableCell>

                  {/* Debit (IDR) */}
                  <TableCell className="text-right">
                    <MoneyInput
                      value={row.debit}
                      onChangeValue={(val) =>
                        updateRow(row.tempId, (r) => ({
                          ...r,
                          debit: val,
                          credit: val > 0 ? 0 : r.credit,
                        }))
                      }
                      currency="IDR"
                      disabled={isDebitDisabled}
                      placeholder={isCreditFilled ? 'Kredit aktif' : '0'}
                      className={cn(
                        'h-9 text-xs text-right font-semibold bg-white',
                        isDebitDisabled
                          ? 'text-slate-400 bg-slate-100 opacity-60 cursor-not-allowed'
                          : 'text-emerald-700'
                      )}
                    />
                  </TableCell>

                  {/* Kredit (IDR) */}
                  <TableCell className="text-right">
                    <MoneyInput
                      value={row.credit}
                      onChangeValue={(val) =>
                        updateRow(row.tempId, (r) => ({
                          ...r,
                          credit: val,
                          debit: val > 0 ? 0 : r.debit,
                        }))
                      }
                      currency="IDR"
                      disabled={isCreditDisabled}
                      placeholder={isDebitFilled ? 'Debit aktif' : '0'}
                      className={cn(
                        'h-9 text-xs text-right font-semibold bg-white',
                        isCreditDisabled
                          ? 'text-slate-400 bg-slate-100 opacity-60 cursor-not-allowed'
                          : 'text-rose-700'
                      )}
                    />
                  </TableCell>

                  {/* Catatan */}
                  <TableCell>
                    <Input
                      value={row.note}
                      onChange={(e) =>
                        updateRow(row.tempId, (r) => ({ ...r, note: e.target.value }))
                      }
                      placeholder="Catatan..."
                      className="h-9 text-xs bg-white"
                      disabled={disabled || isSaving}
                    />
                  </TableCell>

                  {/* Aksi: Copy & Hapus */}
                  <TableCell className="text-center sticky right-0 bg-white">
                    <div className="flex items-center justify-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md"
                        title="Salin baris ini ke draf entri baru"
                        disabled={disabled || isSaving}
                        onClick={() => handleCopyRow(row)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                        title={row.id ? 'Hapus jurnal tersimpan' : rows.length <= 1 ? 'Kosongkan baris' : 'Hapus baris'}
                        disabled={disabled || isSaving}
                        onClick={() => handleRemoveRow(row)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>

          {/* Table Footer: Totals & Selisih (Full IDR) */}
          <TableFooter className="bg-slate-50/90 border-t-2 border-slate-300 font-semibold text-xs">
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={2} className="py-2.5 px-4 text-right uppercase tracking-wider text-slate-700 font-bold">
                Total Jurnal IDR
              </TableCell>
              <TableCell className="py-2.5 px-4 text-right font-bold text-emerald-800 tabular-nums">
                {currenciesFormat('idr', totalDebit)}
              </TableCell>
              <TableCell className="py-2.5 px-4 text-right font-bold text-rose-800 tabular-nums">
                {currenciesFormat('idr', totalCredit)}
              </TableCell>
              <TableCell colSpan={2} className="py-2.5 px-4 text-center">
                <span className="text-[11px] text-slate-600 font-medium">
                  Selisih: {currenciesFormat('idr', Math.abs(totalDebit - totalCredit))}
                </span>
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      {/* Action Buttons: Tambah Jurnal & Simpan Jurnal */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={handleAddNewRow}
          disabled={disabled || isSaving}
          className="w-full sm:w-auto text-slate-700 hover:text-slate-900 border-dashed border-slate-300 hover:border-slate-400 text-xs"
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Tambah Jurnal
        </Button>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <Button
            type="button"
            onClick={() => void handleSaveAll()}
            disabled={disabled || isSaving || rows.length === 0}
            className="w-full sm:w-auto bg-slate-900 hover:bg-slate-800 text-white text-xs"
          >
            {isSaving ? (
              <LoadingState variant="inline" text="Menyimpan..." iconClassName="text-white" />
            ) : (
              <>
                <Check className="mr-1.5 h-4 w-4" />
                Simpan Jurnal
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Delete Confirmation Alert Dialog for Saved Billings */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Jurnal?</AlertDialogTitle>
            <AlertDialogDescription>
              Anda yakin ingin menghapus pembayaran sebesar{' '}
              <span className="font-semibold">
                {deleteTarget ? currenciesFormat('idr', deleteTarget.amount) : ''}
              </span>
              ? Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700"
              disabled={deleteMutation.isPending}
              onClick={() => void handleDelete()}
            >
              {deleteMutation.isPending ? (
                <>
                  <LoadingState variant="inline" text={null} />
                  Menghapus...
                </>
              ) : (
                'Hapus'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
