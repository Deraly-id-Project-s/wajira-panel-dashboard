import { useEffect } from 'react';
import { useCompany } from '@/contexts/CompanyContext';

const DEFAULT_PALETTE = {
  primary: '#ed333b',
  secondary: '#dc2626',
  accent: '#fb923c',
  sidebar: '#f8fafc',
  topbar: '#ffffff',
} as const;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeHexColor(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

function sanitizeOpacity(value: number | string | null | undefined, fallback = 1): number {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(1, Math.max(0, parsed));
}

function hexToRgba(hex: string, opacity: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

/**
 * Menerapkan pallet warna & gaya sidebar/topbar perusahaan aktif dari companyPreference ke CSS variable root.
 * Jika perusahaan belum memiliki pallet, otomatis menggunakan fallback default dari globals.css.
 */
export function useCompanyPalette() {
  const { activeCompany } = useCompany();
  const preference = activeCompany?.company_preference;

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const primary = sanitizeHexColor(preference?.primary_color, DEFAULT_PALETTE.primary);
    const secondary = sanitizeHexColor(preference?.secondary_color, DEFAULT_PALETTE.secondary);
    const accent = sanitizeHexColor(preference?.accent_color, DEFAULT_PALETTE.accent);
    const sidebarColor = sanitizeHexColor(preference?.sidebar_color, DEFAULT_PALETTE.sidebar);
    const topbarColor = sanitizeHexColor(preference?.topbar_color, DEFAULT_PALETTE.topbar);
    const sidebarOpacity = sanitizeOpacity(preference?.sidebar_opacity, 1);
    const topbarOpacity = sanitizeOpacity(preference?.topbar_opacity, 1);

    const root = document.documentElement;
    root.style.setProperty('--company-primary', primary);
    root.style.setProperty('--company-secondary', secondary);
    root.style.setProperty('--company-accent', accent);
    root.style.setProperty(
      '--company-gradient',
      `linear-gradient(to right, ${primary} 0%, ${accent} 50%, ${secondary} 100%)`,
    );
    root.style.setProperty('--company-sidebar-bg', hexToRgba(sidebarColor, sidebarOpacity));
    root.style.setProperty('--company-topbar-bg', hexToRgba(topbarColor, topbarOpacity));
  }, [
    preference?.primary_color,
    preference?.secondary_color,
    preference?.accent_color,
    preference?.sidebar_color,
    preference?.topbar_color,
    preference?.sidebar_opacity,
    preference?.topbar_opacity,
  ]);
}
