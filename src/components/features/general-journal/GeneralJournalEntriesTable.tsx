'use client';

import { useMemo, useState, useCallback, useEffect } from 'react';
import { Plus, Trash2, Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import type { Account } from '@/@types/account.types';
import type {
  GeneralJournal,
  GeneralJournalBillingPayment,
} from '@/@types/general-journal.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LoadingState } from '@/components/ui/loading-state';
import { MoneyInput } from '@/components/ui/money-input';
import RequiredMark from '@/components/ui/required-mark';
import { SearchableSelect, type SearchableSelectOption } from '@/components/ui/searchable-select';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import {
  useCreateGeneralJournalBillingPayment,
  useUpdateGeneralJournalBillingPayment,
} from '@/hooks/useGeneralJournal';
import { getApiErrorMessage } from '@/utils/apiErrorHandler';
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

interface EntryTableRow {
  tempId: string;
  id?: number;
  account_id: number;
  debit: number;
  credit: number;
  note: string;
  isDirty?: boolean;
}

interface Props {
  journal: GeneralJournal;
  payments: GeneralJournalBillingPayment[];
  billingId?: number;
  accounts?: Account[];
  isAccountsLoading?: boolean;
  isPaid?: boolean;
  canEdit: boolean;
  isUsd?: boolean;
  totalDebit?: number;
  totalCredit?: number;
  paidDebit?: number;
  paidCredit?: number;
  remainingDebit?: number;
  remainingCredit?: number;
  isDebitSettled?: boolean;
  isCreditSettled?: boolean;
  onAddPayment?: (defaultType?: 'debit' | 'credit') => void;
  onEditPayment?: (payment: GeneralJournalBillingPayment) => void;
  onDeletePayment: (payment: GeneralJournalBillingPayment) => void;
}

export default function GeneralJournalEntriesTable({
  journal,
  payments,
  accounts = [],
  isAccountsLoading = false,
  isPaid = false,
  canEdit,
  onDeletePayment,
}: Props) {
  const createPaymentMutation = useCreateGeneralJournalBillingPayment(journal.id);
  const updatePaymentMutation = useUpdateGeneralJournalBillingPayment(journal.id);

  const isPaymentCredit = useCallback(
    (payment: GeneralJournalBillingPayment) => {
      const rawType = (payment.type || '').toLowerCase().trim();
      if (rawType === 'credit' || rawType === 'kredit') return true;
      if (rawType === 'debit' || rawType === 'debet') return false;
      const acc = accounts.find((a) => Number(a.id) === Number(payment.account_id));
      const accType = (payment.account?.type || acc?.type || '').toLowerCase().trim();
      return accType === 'credit' || accType === 'kredit';
    },
    [accounts]
  );

  const createEmptyRow = useCallback(
    (): EntryTableRow => ({
      tempId: `draft-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      account_id: 0,
      debit: 0,
      credit: 0,
      note: journal.note || '',
      isDirty: false,
    }),
    [journal.note]
  );

  const [rows, setRows] = useState<EntryTableRow[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const disabled = !canEdit || isPaid;

  useEffect(() => {
    const savedRows: EntryTableRow[] = payments.map((p) => {
      const creditSide = isPaymentCredit(p);
      const amount = Number(p.amount || 0);
      return {
        tempId: `saved-${p.id}`,
        id: p.id,
        account_id: Number(p.account_id || 0),
        debit: creditSide ? 0 : amount,
        credit: creditSide ? amount : 0,
        note: p.note || journal.note || '',
        isDirty: false,
      };
    });

    setRows(savedRows.length > 0 ? savedRows : [createEmptyRow()]);
  }, [payments, isPaymentCredit, createEmptyRow, journal.note]);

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

  const isBalanced = totalDebit > 0 && totalCredit > 0 && Math.abs(totalDebit - totalCredit) < 0.01;
  const hasAnyNominal = totalDebit > 0 || totalCredit > 0;

  const accountSelectOptions = useMemo<SearchableSelectOption[]>(
    () =>
      accounts.map((a) => ({
        value: String(a.id),
        label: formatAccountOptionLabel(a),
        subtitle: a.description || undefined,
      })),
    [accounts]
  );

  const updateRow = useCallback((tempId: string, updater: (row: EntryTableRow) => EntryTableRow) => {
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

  const handleCopyRow = (row: EntryTableRow) => {
    const newRow: EntryTableRow = {
      tempId: `draft-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      account_id: 0,
      debit: Number(row.debit || 0),
      credit: Number(row.credit || 0),
      note: row.note || journal.note || '',
      isDirty: false,
    };
    setRows((prev) => [...prev, newRow]);
    toast.info('Baris jurnal berhasil disalin. Silakan pilih akun COA untuk baris baru.');
  };

  const handleRemoveRow = (row: EntryTableRow) => {
    if (row.id) {
      const savedTarget = payments.find((p) => p.id === row.id);
      if (savedTarget) {
        onDeletePayment(savedTarget);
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

    setIsSaving(true);
    try {
      for (const row of dirtySavedRows) {
        if (!row.id) continue;
        const isDebit = row.debit > 0;
        await updatePaymentMutation.mutateAsync({
          id: row.id,
          payload: {
            account_id: row.account_id,
            type: isDebit ? 'debit' : 'credit',
            amount: isDebit ? row.debit : row.credit,
            note: row.note || journal.note || '',
          },
        });
      }

      for (const row of newRowsToCreate) {
        const isDebit = row.debit > 0;
        await createPaymentMutation.mutateAsync({
          general_journal_id: journal.id,
          account_id: row.account_id,
          type: isDebit ? 'debit' : 'credit',
          amount: isDebit ? row.debit : row.credit,
          note: row.note || journal.note || '',
        });
      }

      toast.success('Data jurnal pembayaran berhasil disimpan');
    } catch (error) {
      toast.error(getApiErrorMessage(error) || 'Gagal menyimpan data jurnal');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4 rounded-md border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      {/* Header Info & Status Keseimbangan */}
      <div className="flex flex-col items-stretch gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">Rincian Pembayaran Jurnal</h3>
            {journal.code && (
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-0.5 text-xs text-slate-600 font-medium">
                <span>Ref: {journal.code}</span>
              </div>
            )}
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
                  <TableCell className="text-center font-medium text-slate-500">
                    {idx + 1}
                  </TableCell>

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
                      loading={isAccountsLoading}
                      disabled={disabled || isSaving}
                      className="h-9 bg-white text-xs border-slate-200"
                    />
                  </TableCell>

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

        {!isPaid && (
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
        )}
      </div>
    </div>
  );
}
