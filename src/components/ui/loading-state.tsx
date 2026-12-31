import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { BounceLoader } from './bounce-loader';
import { HashLoader } from './hash-loader';
import { SlidingSquaresLoader } from './sliding-squares-loader';
import { cn } from '@/lib/utils';

export interface LoadingStateProps {
  /**
   * Variasi tampilan loading state.
   * - `page`: Memusatkan loading secara vertikal dan horizontal dengan tinggi minimal 50vh.
   * - `section`: Loading dengan padding menengah (py-10). Cocok untuk di dalam card.
   * - `inline`: Loading tanpa margin/padding (inline flex).
   * - `fullscreen`: Menutupi seluruh layar dengan backdrop semi transparan.
   * @default "page"
   */
  variant?: 'page' | 'section' | 'inline' | 'fullscreen';
  /**
   * Tipe loader icon: 'sliding-squares' (SlidingSquaresLoader), 'bounce' (BounceLoader), 'spin' (Loader2), atau 'hash' (HashLoader).
   * @default "sliding-squares"
   */
  loaderType?: 'bounce' | 'spin' | 'hash' | 'sliding-squares';
  /**
   * Teks utama yang ditampilkan di bawah atau di samping spinner.
   * Berikan nilai `null` untuk menyembunyikan teks.
   * @default "Sedang memuat data..." (untuk variant page, section, fullscreen)
   */
  text?: React.ReactNode | null;
  /**
   * Informasi tambahan di bawah teks utama (tidak tampil pada variant inline).
   * Berikan nilai `null` untuk menyembunyikan informasi.
   * @default "Mohon tunggu sebentar, sistem sedang menyiapkan data untuk Anda." (untuk variant page dan fullscreen)
   */
  description?: React.ReactNode | null;
  /**
   * Warna loader.
   * @default "var(--company-primary, #ed333b)"
   */
  color?: string;
  /**
   * Tambahan class untuk container (pembungkus) loading.
   */
  className?: string;
  /**
   * Tambahan class untuk ikon spinner (misal untuk merubah warna/ukuran).
   */
  iconClassName?: string;
}

export function LoadingState({
  variant = 'page',
  loaderType = 'sliding-squares',
  text,
  description,
  color = 'var(--company-primary, #ed333b)',
  className,
  iconClassName,
}: LoadingStateProps) {
  const isInline = variant === 'inline';
  const effectiveLoaderType = loaderType;

  // Set default text & description jika tidak secara eksplisit di-set null
  const defaultText = text === undefined && !isInline ? 'Sedang memuat data...' : text;
  const defaultDescription =
    description === undefined && (variant === 'page' || variant === 'fullscreen')
      ? 'Mohon tunggu sebentar, sistem sedang menyiapkan data untuk Anda.'
      : description;

  const getContainerClassName = () => {
    switch (variant) {
      case 'fullscreen':
        return 'fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-white/80 backdrop-blur-sm';
      case 'page':
        return 'flex min-h-[75vh] w-full flex-col items-center justify-center gap-4';
      case 'section':
        return 'flex flex-col items-center justify-center gap-3 py-10';
      case 'inline':
        return 'inline-flex items-center gap-2';
      default:
        return '';
    }
  };

  const getIconClassName = () => {
    switch (variant) {
      case 'fullscreen':
      case 'page':
        return 'h-8 w-8 text-muted-foreground';
      case 'section':
        return 'h-6 w-6 text-muted-foreground';
      case 'inline':
        return 'h-4 w-4 text-muted-foreground';
      default:
        return 'h-5 w-5';
    }
  };

  const getBounceSize = () => {
    switch (variant) {
      case 'fullscreen':
      case 'page':
        return 48;
      case 'section':
        return 36;
      case 'inline':
        return 18;
      default:
        return 32;
    }
  };

  const getHashSize = () => {
    switch (variant) {
      case 'fullscreen':
      case 'page':
        return 36;
      case 'section':
        return 28;
      case 'inline':
        return 16;
      default:
        return 24;
    }
  };

  const getSlidingSquaresSize = () => {
    switch (variant) {
      case 'fullscreen':
      case 'page':
        return 44;
      case 'section':
        return 34;
      case 'inline':
        return 16;
      default:
        return 28;
    }
  };

  const renderLoader = () => {
    if (effectiveLoaderType === 'sliding-squares') {
      return <SlidingSquaresLoader size={getSlidingSquaresSize()} color={color} className={iconClassName} />;
    }
    if (effectiveLoaderType === 'bounce') {
      return <BounceLoader size={getBounceSize()} color={color} className={iconClassName} />;
    }
    if (effectiveLoaderType === 'hash') {
      return <HashLoader size={getHashSize()} color={color} className={iconClassName} />;
    }
    return <Loader2 className={cn('animate-spin', getIconClassName(), iconClassName)} style={{ color }} />;
  };

  return (
    <div className={cn(getContainerClassName(), className)}>
      {renderLoader()}
      {(defaultText !== null || (!isInline && defaultDescription)) && (
        <div className={cn('flex flex-col items-center text-center', isInline ? 'items-start text-left' : 'gap-1')}>
          {defaultText !== null && (
            <p className={cn('text-sm font-medium text-slate-700', isInline && 'text-xs font-normal text-muted-foreground')}>
              {defaultText}
            </p>
          )}
          {!isInline && defaultDescription ? (
            <p className="max-w-xs text-xs text-slate-400">
              {defaultDescription}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
