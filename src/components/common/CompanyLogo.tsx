'use client';

import { useEffect, useState } from 'react';
import { getParsedImageUrl } from '@/lib/utils/image';
import { cn } from '@/lib/utils';

export interface CompanyLogoProps {
  name?: string | null;
  logoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CompanyLogoProps['size']>, string> = {
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-10 w-10 text-sm',
};

function getCompanyInitials(name?: string | null): string {
  const cleaned = (name ?? '').trim();
  if (!cleaned) return 'PT';

  const words = cleaned
    .split(/\s+/)
    .filter((word) => word.length > 0 && word.toUpperCase() !== 'PT');

  const source = words.length > 0 ? words : cleaned.split(/\s+/);
  return source
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('') || 'PT';
}

/**
 * Menampilkan logo perusahaan dari CompanyPreference dengan fallback inisial yang lembut.
 */
export function CompanyLogo({
  name,
  logoUrl,
  size = 'sm',
  className,
}: CompanyLogoProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [logoUrl]);

  const resolvedUrl =
    logoUrl && logoUrl.trim() === '/wajira-logo.png'
      ? '/wajira-logo.png'
      : getParsedImageUrl(logoUrl);
  const showImage = Boolean(resolvedUrl && !hasError);
  const initials = getCompanyInitials(name);

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-100 font-semibold text-slate-700 select-none',
        SIZE_CLASSES[size],
        className,
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resolvedUrl}
          alt={name ? `Logo ${name}` : 'Logo Perusahaan'}
          className="h-full w-full object-contain p-0.5"
          onError={() => setHasError(true)}
        />
      ) : (
        <span>{initials}</span>
      )}
    </span>
  );
}
