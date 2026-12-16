import React from 'react';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ImportGuideProps {
  title?: string;
  image?: string | null;
  imageAlt?: string;
  imageCaption?: string;
  mandatoryFields?: string[];
  formats?: string;
  maxSize?: string;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Reusable import rules & mandatory column visual guide box.
 */
export function ImportGuide({
  title = 'Keterangan & Aturan Import',
  image = '/assets/import-guide.png',
  imageAlt = 'Panduan Kolom Mandatory Import',
  imageCaption = 'Contoh penandaan kolom mandatory (berwarna kuning) pada template Excel.',
  mandatoryFields = [],
  formats = '.xlsx, .xls, atau .csv',
  maxSize = '10 MB',
  className,
  children,
}: ImportGuideProps) {
  const mandatoryList = mandatoryFields.filter((field) => Boolean(field && field.trim()));

  return (
    <div className={cn('rounded-md border border-slate-200 bg-slate-50/70 p-4', className)}>
      <div className="flex flex-col gap-4 items-start">
        {image ? (
          <div className="flex flex-col items-center justify-center text-center w-full shrink-0 mx-auto md:mx-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image}
              alt={imageAlt}
              className="w-auto rounded border border-slate-200 bg-white object-contain shadow-xs"
            />
            {imageCaption ? (
              <p className="mt-2 text-[11px] leading-snug text-slate-500">{imageCaption}</p>
            ) : null}
          </div>
        ) : null}

        <div className="flex-1 min-w-0">
          <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 mb-2">
            <Info className="h-4 w-4 text-blue-600 shrink-0" />
            <span>{title}</span>
          </h4>
          <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-700 leading-relaxed">
            <li>
              Format file yang diizinkan <strong>harus</strong>{' '}
              <code className="rounded bg-slate-200/80 px-1 py-0.5 text-[11px] font-medium text-slate-900">
                {formats}
              </code>
              .
            </li>
            <li>
              <strong>Tidak boleh menghapus atau menambah row/kolom header baru</strong> pada template Excel.
            </li>
            {mandatoryList.length > 0 ? (
              <li>
                <strong>Wajib mengisi data pada kolom mandatory (berwarna kuning)</strong>:{' '}
                {mandatoryList.map((field, index) => (
                  <React.Fragment key={field}>
                    {index > 0 ? ', ' : ''}
                    <em>{field}</em>
                  </React.Fragment>
                ))}
                .
              </li>
            ) : null}
            {children}
            <li>
              Batas maksimal ukuran file unggahan adalah <strong>{maxSize}</strong>.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

interface CsvGuideProps {
  headers?: string[];
  rows?: React.ReactNode[][];
  guideNotes?: React.ReactNode;
  title?: string;
  mandatoryFields?: string[];
}

export function CsvGuide({ headers = [], guideNotes, title, mandatoryFields }: CsvGuideProps) {
  const resolvedMandatory = mandatoryFields ?? headers;

  return (
    <ImportGuide title={title} mandatoryFields={resolvedMandatory}>
      {guideNotes ? <li>{guideNotes}</li> : null}
    </ImportGuide>
  );
}
