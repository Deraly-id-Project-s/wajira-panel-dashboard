import { useMemo } from 'react';
import { MoreVertical } from 'lucide-react';
import BaseTable, { type ColumnDef } from '@/components/ui/base-table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { DocumentTemplate } from '@/@types/document-template.types';
import { getAvailableLanguages, getLocalizedContent } from '@/services/document-template.service';

interface Props {
  data: DocumentTemplate[];
  loading?: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (item: DocumentTemplate) => void;
  onDelete: (item: DocumentTemplate) => void;
}

const LANGUAGE_BADGES: Record<string, { label: string; flag: string; tone: string }> = {
  id: { label: 'Bahasa Indonesia', flag: '🇮🇩', tone: 'border-red-200 bg-red-50 text-red-700' },
  en: { label: 'English', flag: '🇬🇧', tone: 'border-blue-200 bg-blue-50 text-blue-700' },
  zh: { label: 'Chinese', flag: '🇨🇳', tone: 'border-amber-200 bg-amber-50 text-amber-700' },
  es: { label: 'Spanish', flag: '🇪🇸', tone: 'border-yellow-200 bg-yellow-50 text-yellow-800' },
  ja: { label: 'Japanese', flag: '🇯🇵', tone: 'border-rose-200 bg-rose-50 text-rose-700' },
  hi: { label: 'Hindi', flag: '🇮🇳', tone: 'border-orange-200 bg-orange-50 text-orange-700' },
};

export function DocumentTemplateTable({ data, loading, canEdit, canDelete, onEdit, onDelete }: Props) {
  const columns = useMemo<ColumnDef<DocumentTemplate>[]>(() => [
    {
      header: 'NAMA TEMPLATE',
      accessorKey: 'name',
      sortable: true,
      cell: (item) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-900">{item.name}</span>
          {item.isDefault && (
            <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 text-[10px] px-1.5 py-0">
              Default
            </Badge>
          )}
        </div>
      ),
    },
    {
      header: 'TERJEMAHAN',
      id: 'languages',
      cell: (item) => {
        const availableLangs = getAvailableLanguages(item);
        if (availableLangs.length === 0) {
          return <span className="text-xs text-slate-400 italic">Belum ada konten</span>;
        }
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            {availableLangs.map((langKey) => {
              const conf = LANGUAGE_BADGES[langKey.toLowerCase()] ?? {
                label: langKey.toUpperCase(),
                flag: '🌐',
                tone: 'border-slate-200 bg-slate-50 text-slate-700',
              };
              return (
                <Badge
                  key={langKey}
                  variant="outline"
                  className={conf.tone}
                  title={conf.label}
                >
                  <span className="mr-1">{conf.flag}</span>
                  <span className="font-mono text-[10px] font-semibold">{langKey.toUpperCase()}</span>
                </Badge>
              );
            })}
          </div>
        );
      },
    },
    {
      header: 'SUBJECT',
      accessorKey: 'subject',
      sortable: true,
      cell: (item) => (
        <span className="text-slate-700 font-medium">
          {getLocalizedContent(item.subject, 'id') || '-'}
        </span>
      ),
    },
    {
      header: 'PENANDATANGAN',
      accessorKey: 'personSigner',
      cell: (item) => {
        if (item.signers && item.signers.length > 0) {
          const names = item.signers.map((s) => s.signer_name).filter(Boolean);
          if (names.length > 1) {
            return (
              <div className="flex flex-col text-xs">
                <span className="font-medium text-slate-800">{names[0]}</span>
                <span className="text-[10px] text-slate-500 font-medium">+{names.length - 1} lainnya</span>
              </div>
            );
          }
          return <span className="text-slate-800">{names[0] || item.personSigner || '-'}</span>;
        }
        return <span className="text-slate-800">{item.personSigner || '-'}</span>;
      },
    },
    {
      header: 'DIPERBARUI',
      accessorKey: 'updatedAt',
      cell: (item) => (item.updatedAt ? new Date(item.updatedAt).toLocaleDateString('id-ID') : '-'),
    },
    {
      header: 'AKSI',
      id: 'actions',
      alignment: 'center',
      sticky: 'right',
      cell: (item) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="h-8 w-8 p-0 rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem disabled={!canEdit} onClick={() => onEdit(item)}>
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!canDelete || item.isLock}
              onClick={() => onDelete(item)}
              className="text-red-600 focus:text-red-600"
            >
              Hapus
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ], [canEdit, canDelete, onEdit, onDelete]);

  return <BaseTable data={data} columns={columns} loading={loading} />;
}
