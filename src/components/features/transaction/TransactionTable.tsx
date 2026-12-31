import { useMemo } from 'react';
import type { Transaction } from '@/@types/transaction.types';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Lock, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/utils/format';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { CopyBox } from '@/components/ui/copy-box';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { TransactionUpdateRequestIndicator } from '@/components/features/transaction/TransactionUpdateRequestIndicator';
import BaseTable, { ColumnDef, TableSummaryFooterRow, type TableSummaryCell } from '@/components/ui/base-table';
import { TableRow, TableHead } from '@/components/ui/table';
import { useCompany } from '@/contexts/CompanyContext';
import { useKas } from '@/hooks/useKas';

interface Props {
  data: Transaction[];
  loading?: boolean;
  emptyMessage?: string;
  onEdit: (trx: Transaction) => void;
  onDelete: (trx: Transaction) => void;
  onSyncCashFlow?: (trx: Transaction) => void;
  canEdit: boolean;
  canDelete: boolean;
}

interface KasColumnConfig {
  key: string;
  header: string;
  kasGroup: 'bank' | 'cash';
  flowType: 'debet' | 'credit';
  cashId?: number;
  cashCodes: string[];
  currency: string;
  currencySymbol?: string | null;
  legacyKey?: 'debitUSD' | 'creditUSD' | 'debitIDR' | 'creditIDR' | 'debitCash' | 'creditCash';
  headerClassName?: string;
  className?: string;
}

interface NormalizedKasAccount {
  id?: number;
  code: string;
  label: string;
  kasGroup: 'bank' | 'cash';
  currency: string;
  currencySymbol?: string | null;
}

const DISABLED_CURRENCY_TYPES = new Set(['sar', 'riyal']);

const DEFAULT_KAS_ACCOUNTS: NormalizedKasAccount[] = [
  { id: undefined, code: 'bca_usd', label: 'BCA USD', kasGroup: 'bank', currency: 'usd', currencySymbol: '$' },
  { id: undefined, code: 'bca_idr', label: 'BCA IDR', kasGroup: 'bank', currency: 'idr', currencySymbol: 'Rp' },
  { id: undefined, code: 'cash_idr', label: 'Cash', kasGroup: 'cash', currency: 'idr', currencySymbol: 'Rp' },
  { id: undefined, code: 'petty_cash', label: 'Kas Kecil', kasGroup: 'cash', currency: 'idr', currencySymbol: 'Rp' },
];

const LEGACY_KEY_MAP: Record<string, { debet?: KasColumnConfig['legacyKey']; credit?: KasColumnConfig['legacyKey']; aliases: string[] }> = {
  bca_usd: { debet: 'debitUSD', credit: 'creditUSD', aliases: ['bca_usd'] },
  bca_idr: { debet: 'debitIDR', credit: 'creditIDR', aliases: ['bca_idr'] },
  bsi_sar: { aliases: ['bsi_sar', 'bsi_riyal'] },
  cash_idr: { debet: 'debitCash', credit: 'creditCash', aliases: ['cash_idr', 'cash'] },
};

function buildDynamicKasColumnConfigs(
  kasList: Array<{
    id: number | string;
    code: string;
    cash_name?: string;
    description?: string;
    type: string;
    currency_type?: string | null;
    currency_symbol?: string | null;
  }>,
  transactions: Transaction[],
): KasColumnConfig[] {
  const accountMap = new Map<string, NormalizedKasAccount>();

  const registerAccount = (acc: NormalizedKasAccount) => {
    if (DISABLED_CURRENCY_TYPES.has(acc.currency.toLowerCase())) return;
    const mapKey = acc.code || `id:${acc.id}`;
    if (!mapKey || accountMap.has(mapKey)) return;
    accountMap.set(mapKey, acc);
  };

  kasList.forEach((kas) => {
    const code = String(kas.code || '').toLowerCase();
    registerAccount({
      id: Number(kas.id),
      code,
      label: kas.cash_name || kas.description || kas.code || `Kas #${kas.id}`,
      kasGroup: String(kas.type || 'bank').toLowerCase() === 'cash' ? 'cash' : 'bank',
      currency: String(kas.currency_type || 'idr').toLowerCase(),
      currencySymbol: kas.currency_symbol ?? null,
    });
  });

  transactions.forEach((trx) => {
    (trx.transaction_flow_cashes ?? []).forEach((row) => {
      if (!row.cash && !row.cash_id) return;
      const code = String(row.cash?.code || '').toLowerCase();
      registerAccount({
        id: Number(row.cash?.id ?? row.cash_id),
        code,
        label: row.cash?.cash_name || row.cash?.description || row.cash?.code || `Kas #${row.cash_id}`,
        kasGroup: String(row.cash?.type || 'bank').toLowerCase() === 'cash' ? 'cash' : 'bank',
        currency: String(row.cash?.currency_type || 'idr').toLowerCase(),
        currencySymbol: row.cash?.currency_symbol ?? null,
      });
    });
  });

  const accounts = accountMap.size > 0 ? Array.from(accountMap.values()) : DEFAULT_KAS_ACCOUNTS;
  const bankAccounts = accounts.filter((acc) => acc.kasGroup === 'bank');
  const cashAccounts = accounts.filter((acc) => acc.kasGroup === 'cash');
  const orderedAccounts = [...bankAccounts, ...cashAccounts];

  const configs: KasColumnConfig[] = [];

  orderedAccounts.forEach((acc) => {
    const legacyMeta = LEGACY_KEY_MAP[acc.code];
    const cashCodes = legacyMeta?.aliases ?? (acc.code ? [acc.code] : []);

    (['debet', 'credit'] as const).forEach((flowType) => {
      const legacyKey = flowType === 'debet' ? legacyMeta?.debet : legacyMeta?.credit;
      configs.push({
        key: `${acc.code || acc.id}_${flowType}`,
        header: `${flowType === 'debet' ? 'Debet' : 'Kredit'} ${acc.label}`,
        kasGroup: acc.kasGroup,
        flowType,
        cashId: acc.id,
        cashCodes,
        currency: acc.currency,
        currencySymbol: acc.currencySymbol,
        legacyKey,
      });
    });
  });

  const firstBankIndex = configs.findIndex((cfg) => cfg.kasGroup === 'bank');
  const lastBankIndex = configs.map((cfg) => cfg.kasGroup).lastIndexOf('bank');
  const lastCashIndex = configs.map((cfg) => cfg.kasGroup).lastIndexOf('cash');

  if (firstBankIndex >= 0) {
    configs[firstBankIndex].headerClassName = 'border-l border-slate-200';
  }
  if (lastBankIndex >= 0) {
    configs[lastBankIndex].headerClassName = [configs[lastBankIndex].headerClassName, 'border-r border-slate-200']
      .filter(Boolean)
      .join(' ');
    configs[lastBankIndex].className = 'border-r border-slate-100';
  }
  if (lastCashIndex >= 0) {
    configs[lastCashIndex].headerClassName = 'border-r border-slate-200';
    configs[lastCashIndex].className = 'border-r border-slate-100';
  }

  return configs;
}

function getKasColumnValue(trx: Transaction, cfg: KasColumnConfig): { amount: number; symbol?: string | null } {
  const pivotRows = trx.transaction_flow_cashes ?? [];
  if (pivotRows.length > 0) {
    const matched = pivotRows.filter((row) => {
      const rowType = row.type === 'credit' ? 'credit' : 'debet';
      if (rowType !== cfg.flowType) return false;
      if (cfg.cashId !== undefined && Number(row.cash_id) === cfg.cashId) return true;
      const code = String(row.cash?.code || '').toLowerCase();
      return Boolean(code && cfg.cashCodes.includes(code));
    });
    const amount = matched.reduce((sum, row) => sum + Number(row.amount || 0), 0);
    const symbol = matched[0]?.cash?.currency_symbol ?? cfg.currencySymbol;
    return { amount, symbol };
  }

  return {
    amount: cfg.legacyKey ? Number(trx[cfg.legacyKey] || 0) : 0,
    symbol: cfg.currencySymbol,
  };
}

export function TransactionTable({
  data,
  loading = false,
  emptyMessage = 'Belum ada data arus transaksi.',
  onEdit,
  onDelete,
  onSyncCashFlow,
  canEdit,
  canDelete,
}: Props) {
  const { companyId } = useCompany();
  const { data: kasResponse } = useKas(companyId || undefined);
  const kasList = useMemo(() => kasResponse?.data ?? [], [kasResponse?.data]);

  const kasColumnConfigs = useMemo(
    () => buildDynamicKasColumnConfigs(kasList, data),
    [kasList, data],
  );

  const columns = useMemo<ColumnDef<Transaction>[]>(
    () => [
      {
        header: 'TANGGAL',
        id: 'date',
        accessorKey: 'date',
        sortable: true,
        alignment: 'left',
        cell: (trx) => <span className="whitespace-nowrap text-slate-700">{formatDate(trx.date)}</span>,
      },
      {
        header: 'NAMA TRANSAKSI',
        id: 'name',
        accessorKey: 'name',
        sortable: true,
        alignment: 'left',
        cell: (trx) => {
          const isLocked = Boolean(trx.is_lock || trx.isLock);
          const hasUpdateRequest = Boolean(trx.has_update_request || trx.hasUpdateRequest);
          return (
            <div className="flex flex-col items-start gap-1.5 py-0.5">
              <div className="flex items-center gap-1.5">
                <CopyBox text={trx.name || '-'} />
                {isLocked && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span
                          className="inline-flex items-center text-amber-600 shrink-0 cursor-help"
                          title="Data terkunci: memiliki relasi atau terhubung dengan data pembayaran yang ada pada administrasi pembelian/penjualan unit/sparepart/perlengkapan dll."
                        >
                          <Lock className="h-3.5 w-3.5" />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-xs text-xs">
                        Data terkunci: memiliki relasi atau terhubung dengan data pembayaran yang ada pada administrasi pembelian/penjualan unit/sparepart/perlengkapan dll.
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </div>
              {hasUpdateRequest && <TransactionUpdateRequestIndicator variant="badge" />}
            </div>
          );
        },
      },
      ...kasColumnConfigs.map<ColumnDef<Transaction>>((cfg) => ({
        header: cfg.header,
        id: cfg.key,
        accessorKey: cfg.legacyKey ?? cfg.key,
        sortable: Boolean(cfg.legacyKey),
        alignment: 'left',
        headerClassName: cfg.headerClassName,
        className: cfg.className,
        cell: (trx) => {
          const { amount, symbol } = getKasColumnValue(trx, cfg);
          const colorClass = cfg.flowType === 'debet' ? 'text-green-600 font-medium' : 'text-red-600 font-medium';
          return (
            <span className={amount ? colorClass : 'text-slate-400'}>
              {amount ? currenciesFormat(cfg.currency, amount, symbol) : '0'}
            </span>
          );
        },
      })),
      {
        header: 'KETERANGAN',
        id: 'description',
        accessorKey: 'description',
        sortable: true,
        alignment: 'left',
        headerClassName: 'min-w-[280px]',
        className: 'min-w-[280px]',
        cell: (trx) => <CopyBox text={trx.description || '-'} />,
      },
      {
        header: 'BUKTI TRANSAKSI',
        id: 'transactionProof',
        alignment: 'left',
        headerClassName: 'border-l border-slate-200',
        className: 'border-l border-slate-100',
        cell: (trx) =>
          typeof trx.transactionProof === 'string' && trx.transactionProof ? (
            trx.transactionProof.startsWith('http') ? (
              <a
                href={trx.transactionProof}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 hover:underline font-medium"
              >
                Lihat Bukti
              </a>
            ) : (
              <CopyBox text={trx.transactionProof} />
            )
          ) : (
            '-'
          ),
      },
      {
        header: 'ACTION',
        id: 'action',
        alignment: 'left',
        sticky: 'right',
        cell: (trx) => {
          const isLocked = Boolean(trx.is_lock || trx.isLock);
          const isEditDisabled = !canEdit || isLocked;
          const isDeleteDisabled = !canDelete || isLocked;
          const isActionDisabled = isLocked || (isEditDisabled && isDeleteDisabled);

          return (
            <div className="flex justify-center">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="h-8 w-8 p-0 rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    disabled={isActionDisabled}
                    title={
                      isLocked
                        ? 'Data transaksi terkunci karena memiliki relasi atau terhubung dengan data pembayaran yang ada pada administrasi pembelian/penjualan unit/sparepart/perlengkapan dll.'
                        : undefined
                    }
                  >
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-[150px] rounded-md border-slate-200 p-1.5 shadow-lg">
                  <DropdownMenuItem
                    onClick={() => onEdit(trx)}
                    disabled={isEditDisabled}
                    className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer"
                  >
                    Edit
                  </DropdownMenuItem>
                  {onSyncCashFlow && (
                    <DropdownMenuItem
                      onClick={() => onSyncCashFlow(trx)}
                      disabled={isEditDisabled}
                      className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer"
                    >
                      Sinkronasi Kas Harian
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onClick={() => onDelete(trx)}
                    disabled={isDeleteDisabled}
                    className="rounded-md px-3 py-2 text-sm text-red-600 focus:bg-red-50 focus:text-red-600 cursor-pointer"
                  >
                    Hapus
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    [canDelete, canEdit, kasColumnConfigs, onDelete, onEdit, onSyncCashFlow],
  );

  const bankColSpan = kasColumnConfigs.filter((cfg) => cfg.kasGroup === 'bank').length;
  const cashColSpan = kasColumnConfigs.filter((cfg) => cfg.kasGroup === 'cash').length;

  const headerGroups = (
    <TableRow className="hover:bg-transparent border-b border-gray-200">
      <TableHead colSpan={2} className="bg-[#f8f9fa]" />
      {bankColSpan > 0 && (
        <TableHead
          colSpan={bankColSpan}
          className="px-4 py-2 text-center text-xs font-semibold uppercase text-slate-500 border-l border-r border-slate-200 bg-[#f8f9fa]"
        >
          BANK
        </TableHead>
      )}
      {cashColSpan > 0 && (
        <TableHead
          colSpan={cashColSpan}
          className="px-4 py-2 text-center text-xs font-semibold uppercase text-slate-500 border-r border-slate-200 bg-[#f8f9fa]"
        >
          CASH
        </TableHead>
      )}
      <TableHead colSpan={2} className="bg-[#f8f9fa]" />
      <TableHead className="bg-[#f8f9fa] sticky right-0 z-10 border-l border-slate-200 shadow-[-4px_0_6px_-4px_rgba(0,0,0,0.05)] w-[80px] min-w-[80px] max-w-[80px]" />
    </TableRow>
  );

  const summaryCells: TableSummaryCell[] = useMemo(
    () =>
      kasColumnConfigs.map((cfg) => {
        const total = data.reduce((sum, trx) => sum + getKasColumnValue(trx, cfg).amount, 0);
        return {
          key: cfg.key,
          currency: cfg.currency,
          currencySymbol: cfg.currencySymbol,
          value: total,
          colorClass: cfg.flowType === 'debet' ? 'text-green-600' : 'text-red-600',
          className: cfg.headerClassName,
        };
      }),
    [data, kasColumnConfigs],
  );

  const footer = (
    <TableSummaryFooterRow
      label="Total"
      labelColSpan={2}
      cells={summaryCells}
      trailingColSpan={2}
      alignment="left"
    />
  );

  return (
    <BaseTable
      data={data}
      columns={columns}
      loading={loading}
      emptyMessage={emptyMessage}
      headerGroups={headerGroups}
      footer={data.length > 0 ? footer : undefined}
    />
  );
}
