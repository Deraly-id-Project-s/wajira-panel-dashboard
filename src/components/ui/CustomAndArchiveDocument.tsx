'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { Archive } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CustomableReportDocumentDialog } from '@/components/features/document-template/CustomableReportDocumentDialog';
import type { DocumentArchive } from '@/@types/document-archive.types';
import { useCompany } from '@/contexts/CompanyContext';
import {
  getCompanyName,
  getLetterheadByCompanyId,
  resolveCompanyId,
} from '@/lib/print-letterhead';
import type { ReportArchiveColumn, ReportArchiveTotal } from '@/lib/report-archive';
import { cn } from '@/lib/utils';

export interface CustomAndArchiveDocumentProps {
  reportTitle: string;
  data?: object[] | null;
  periodLabel?: string;
  columns?: ReportArchiveColumn[];
  totals?: ReportArchiveTotal[];
  totalLabel?: string;
  archiveSourceLabel?: string;
  companyName?: string;
  fallbackLetterhead?: string;
  defaultDocumentCode?: string;
  defaultArchiveName?: string;
  defaultNotes?: string;
  disabled?: boolean;
  className?: string;
  size?: React.ComponentProps<typeof Button>['size'];
  variant?: React.ComponentProps<typeof Button>['variant'];
  buttonLabel?: string;
  onArchiveSuccess?: (archive: DocumentArchive) => void | Promise<void>;
}

/**
 * Reusable trigger button and dialog for customizing, printing, and archiving documents.
 */
export function CustomAndArchiveDocument({
  reportTitle,
  data,
  periodLabel,
  columns,
  totals,
  totalLabel,
  archiveSourceLabel,
  companyName,
  fallbackLetterhead,
  defaultDocumentCode,
  defaultArchiveName,
  defaultNotes,
  disabled,
  className,
  size,
  variant = 'outline',
  buttonLabel = 'Kustom & Arsipkan',
  onArchiveSuccess,
}: CustomAndArchiveDocumentProps) {
  const router = useRouter();
  const { companyId, companies } = useCompany();
  const [open, setOpen] = useState(false);

  const resolvedCompanyId = useMemo(
    () => resolveCompanyId(router.query.slug, companyId) || 1,
    [companyId, router.query.slug],
  );

  const resolvedCompanyName = useMemo(() => {
    if (companyName) return companyName;
    const slug = typeof router.query.slug === 'string' ? router.query.slug : '';
    const found = companies.find((c) => c.id === resolvedCompanyId || (slug && c.slug === slug));
    return found?.name ? found.name.toUpperCase() : getCompanyName(resolvedCompanyId);
  }, [companies, companyName, resolvedCompanyId, router.query.slug]);

  const resolvedLetterhead = fallbackLetterhead ?? getLetterheadByCompanyId(resolvedCompanyId);

  return (
    <>
      <Button
        type="button"
        size={size}
        variant={variant}
        onClick={() => setOpen(true)}
        disabled={disabled}
        className={cn('w-full sm:w-auto', className)}
      >
        <Archive className="mr-2 h-4 w-4" />
        {buttonLabel}
      </Button>

      <CustomableReportDocumentDialog
        open={open}
        onOpenChange={setOpen}
        reportTitle={reportTitle}
        companyName={resolvedCompanyName}
        periodLabel={periodLabel}
        data={data ?? []}
        columns={columns}
        totals={totals}
        totalLabel={totalLabel}
        archiveSourceLabel={archiveSourceLabel}
        fallbackLetterhead={resolvedLetterhead}
        defaultDocumentCode={defaultDocumentCode}
        defaultArchiveName={defaultArchiveName}
        defaultNotes={defaultNotes}
        onArchiveSuccess={onArchiveSuccess}
      />
    </>
  );
}

export interface DocumentArchiveBadgeProps {
  documentArchiveId?: number | string | null;
  searchCode?: string | null;
  className?: string;
}

/**
 * Clickable badge linking a detail record to its archived document entry.
 */
export function DocumentArchiveBadge({
  documentArchiveId,
  searchCode,
  className,
}: DocumentArchiveBadgeProps) {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';

  if (!documentArchiveId) return null;

  return (
    <Badge
      variant="outline"
      className={cn('border-blue-200 bg-blue-50 text-blue-700 font-semibold cursor-pointer', className)}
      onClick={() =>
        void router.push(
          `/dashboard/${slug}/master/document-archive${searchCode ? `?search=${encodeURIComponent(searchCode)}` : ''}`,
        )
      }
      title="Lihat di Arsip Dokumen"
    >
      Arsip: #{documentArchiveId}
    </Badge>
  );
}
