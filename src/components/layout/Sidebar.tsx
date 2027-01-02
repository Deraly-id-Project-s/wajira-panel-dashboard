import { ChevronDown, Check, Menu, X, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCompany } from '@/contexts/CompanyContext';
import { Company } from '@/services/company.service';
import { getPreferences, getPreferenceValue, getStoredSidebarRtl, PreferenceItem, setStoredSidebarRtl, updatePreference } from '@/services/preference.service';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { useCompanyMenu } from '@/hooks/use-company-menu';
import { MenuItem } from '@/types/menu.types';
import { clearCompanyScopedQueries } from '@/lib/session/query-cache';
import { CompanyLogo } from '@/components/common/CompanyLogo';
import { getParsedImageUrl } from '@/lib/utils/image';
import { AuthService } from '@/features/auth/services/auth.service';

const SIDEBAR_COLLAPSED_PREFERENCE_KEY = 'sidebar_collapsed';
const SIDEBAR_WIDTH_KEY = 'sidebar_width';
const SIDEBAR_MIN_WIDTH = 180;
const SIDEBAR_MAX_WIDTH = 400;
const SIDEBAR_DEFAULT_WIDTH = 256;

const parseBooleanPreference = (value: unknown, fallback = false) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') {
    return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
  }
  return fallback;
};

const readStoredSidebarCollapsed = () => {
  if (typeof window === 'undefined') return false;

  const config = localStorage.getItem('site_config');
  if (!config) return false;

  try {
    const parsed = JSON.parse(config);
    if (Array.isArray(parsed)) {
      const item = parsed.find((i: any) => i && i.key === SIDEBAR_COLLAPSED_PREFERENCE_KEY);
      return item ? parseBooleanPreference(item.value) : false;
    }
    if (typeof parsed === 'object' && parsed !== null) {
      return parseBooleanPreference(parsed[SIDEBAR_COLLAPSED_PREFERENCE_KEY]);
    }
  } catch (e) {
    console.warn(e);
  }

  return false;
};

const readStoredSidebarWidth = (): number => {
  if (typeof window === 'undefined') return SIDEBAR_DEFAULT_WIDTH;
  try {
    const stored = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    if (stored) {
      const w = Number(stored);
      if (w >= SIDEBAR_MIN_WIDTH && w <= SIDEBAR_MAX_WIDTH) return w;
    }
  } catch (e) {
    console.warn(e);
  }
  return SIDEBAR_DEFAULT_WIDTH;
};

const writeStoredSidebarWidth = (width: number) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, String(width));
  } catch (e) {
    console.warn(e);
  }
};

const writeStoredSidebarCollapsed = (collapsed: boolean) => {
  if (typeof window === 'undefined') return;

  try {
    const existing = localStorage.getItem('site_config');
    let configList: Array<{ key: string; value: any }> = [];
    if (existing) {
      try {
        const parsed = JSON.parse(existing);
        if (Array.isArray(parsed)) {
          configList = parsed;
        } else if (typeof parsed === 'object' && parsed !== null) {
          configList = Object.entries(parsed).map(([key, value]) => ({ key, value }));
        }
      } catch (e) {
        configList = [];
      }
    }
    const existingIndex = configList.findIndex((item) => item && item.key === SIDEBAR_COLLAPSED_PREFERENCE_KEY);
    if (existingIndex > -1) {
      configList[existingIndex].value = collapsed;
    } else {
      configList.push({ key: SIDEBAR_COLLAPSED_PREFERENCE_KEY, value: collapsed });
    }
    localStorage.setItem('site_config', JSON.stringify(configList));
  } catch (err) {
    console.warn(err);
  }
};

const ensureReportFallbackSidebarMenus = (menus: MenuItem[], slug: string): MenuItem[] => {
  return menus.map((menu) => {
    if (menu.label !== 'Laporan' || !menu.children) return menu;

    const journalHref = slug ? `/dashboard/${slug}/laporan/laporan-jurnal` : '/laporan/laporan-jurnal';
    const generalJournalHref = slug ? `/dashboard/${slug}/laporan/laporan-jurnal-umum` : '/laporan/laporan-jurnal-umum';
    const ledgerHref = slug ? `/dashboard/${slug}/laporan/laporan-buku-besar` : '/laporan/laporan-buku-besar';
    const balanceColumnHref = slug ? `/dashboard/${slug}/laporan/laporan-neraca-lajur` : '/laporan/laporan-neraca-lajur';
    const profitLossHref = slug ? `/dashboard/${slug}/laporan/laporan-laba-rugi` : '/laporan/laporan-laba-rugi';
    const balanceReportHref = slug ? `/dashboard/${slug}/laporan/ballance-report` : '/laporan/ballance-report';
    const payableReportHref = slug ? `/dashboard/${slug}/laporan/laporan-hutang` : '/laporan/laporan-hutang';
    const receivableReportHref = slug ? `/dashboard/${slug}/laporan/laporan-piutang` : '/laporan/laporan-piutang';
    const children = [...menu.children];
    const hasJournal = menu.children.some((child) => child.href === journalHref || child.label === 'Laporan Jurnal');
    const hasGeneralJournal = menu.children.some((child) => child.href === generalJournalHref || child.label === 'Laporan Jurnal Umum');
    const hasLedger = menu.children.some((child) => child.href === ledgerHref || child.label === 'Laporan Buku Besar');
    const hasBalanceColumn = menu.children.some((child) => child.href === balanceColumnHref || child.label === 'Laporan Neraca Lajur');
    const hasProfitLoss = menu.children.some((child) => child.href === profitLossHref || child.label === 'Laporan Laba Rugi');
    const hasBalanceReport = menu.children.some((child) => child.href === balanceReportHref || child.label === 'Laporan Neraca');
    const hasPayableReport = menu.children.some((child) => child.href === payableReportHref || child.label === 'Laporan Hutang');
    const hasReceivableReport = menu.children.some((child) => child.href === receivableReportHref || child.label === 'Laporan Piutang');

    if (!hasJournal) {
      const purchaseIndex = children.findIndex((child) => child.label === 'Laporan Pembelian');
      const cashIndex = children.findIndex((child) => child.label === 'Laporan Transaksi Kas');
      const insertIndex = purchaseIndex >= 0 ? purchaseIndex : cashIndex >= 0 ? cashIndex + 1 : children.length;

      children.splice(insertIndex, 0, {
        label: 'Laporan Jurnal',
        href: journalHref,
      });
    }

    if (!hasGeneralJournal) {
      const journalIndex = children.findIndex((child) => child.label === 'Laporan Jurnal');
      const purchaseIndex = children.findIndex((child) => child.label === 'Laporan Pembelian');
      const insertIndex = journalIndex >= 0 ? journalIndex + 1 : purchaseIndex >= 0 ? purchaseIndex : children.length;

      children.splice(insertIndex, 0, {
        label: 'Laporan Jurnal Umum',
        href: generalJournalHref,
      });
    }

    if (!hasLedger) {
      const journalIndex = children.findIndex((child) => child.label === 'Laporan Jurnal');
      const purchaseIndex = children.findIndex((child) => child.label === 'Laporan Pembelian');
      const insertIndex = journalIndex >= 0 ? journalIndex + 1 : purchaseIndex >= 0 ? purchaseIndex : children.length;

      children.splice(insertIndex, 0, {
        label: 'Laporan Buku Besar',
        href: ledgerHref,
      });
    }

    if (!hasBalanceColumn) {
      const ledgerIndex = children.findIndex((child) => child.label === 'Laporan Buku Besar');
      const insertIndex = ledgerIndex >= 0 ? ledgerIndex + 1 : children.length;

      children.splice(insertIndex, 0, {
        label: 'Laporan Neraca Lajur',
        href: balanceColumnHref,
      });
    }

    if (!hasProfitLoss) {
      const balanceColumnIndex = children.findIndex((child) => child.label === 'Laporan Neraca Lajur');
      const ledgerIndex = children.findIndex((child) => child.label === 'Laporan Buku Besar');
      const purchaseIndex = children.findIndex((child) => child.label === 'Laporan Pembelian');
      const insertIndex = balanceColumnIndex >= 0
        ? balanceColumnIndex + 1
        : ledgerIndex >= 0
          ? ledgerIndex + 1
          : purchaseIndex >= 0
            ? purchaseIndex
            : children.length;

      children.splice(insertIndex, 0, {
        label: 'Laporan Laba Rugi',
        href: profitLossHref,
      });
    }

    if (!hasBalanceReport) {
      const profitLossIndex = children.findIndex((child) => child.label === 'Laporan Laba Rugi');
      const purchaseIndex = children.findIndex((child) => child.label === 'Laporan Pembelian');
      const insertIndex = profitLossIndex >= 0
        ? profitLossIndex + 1
        : purchaseIndex >= 0
          ? purchaseIndex
          : children.length;

      children.splice(insertIndex, 0, {
        label: 'Laporan Neraca',
        href: balanceReportHref,
      });
    }

    if (!hasPayableReport) {
      const balanceIndex = children.findIndex((child) => child.label === 'Laporan Neraca');
      const purchaseIndex = children.findIndex((child) => child.label === 'Laporan Pembelian');
      const insertIndex = balanceIndex >= 0
        ? balanceIndex + 1
        : purchaseIndex >= 0
          ? purchaseIndex
          : children.length;

      children.splice(insertIndex, 0, {
        label: 'Laporan Hutang',
        href: payableReportHref,
      });
    }

    if (!hasReceivableReport) {
      const payableIndex = children.findIndex((child) => child.label === 'Laporan Hutang');
      const purchaseIndex = children.findIndex((child) => child.label === 'Laporan Pembelian');
      const insertIndex = payableIndex >= 0
        ? payableIndex + 1
        : purchaseIndex >= 0
          ? purchaseIndex
          : children.length;

      children.splice(insertIndex, 0, {
        label: 'Laporan Piutang',
        href: receivableReportHref,
      });
    }

    const hasExpedition = menu.children.some(
      (child) =>
        child.label === 'Laporan Ekspedisi' ||
        child.label === 'Laporan Surat Jalan' ||
        child.href === (slug ? `/dashboard/${slug}/laporan/laporan-surat-jalan` : '/laporan/laporan-surat-jalan')
    );

    if (hasExpedition) {
      const expeditionMenuItems = [
        { label: 'Laporan Ekspedisi', href: slug ? `/dashboard/${slug}/laporan/laporan-surat-jalan` : '/laporan/laporan-surat-jalan' },
        { label: 'Laporan Invoice', href: slug ? `/dashboard/${slug}/laporan/laporan-invoice` : '/laporan/laporan-invoice' },
        { label: 'Laporan Order List', href: slug ? `/dashboard/${slug}/laporan/order-list-reports` : '/laporan/order-list-reports' },
        { label: 'Laporan Kas Bon', href: slug ? `/dashboard/${slug}/laporan/cash-advance-reports` : '/laporan/cash-advance-reports' },
        { label: 'Laporan Klaim Ekspedisi', href: slug ? `/dashboard/${slug}/laporan/expedition-claim-reports` : '/laporan/expedition-claim-reports' },
      ];

      for (const report of expeditionMenuItems) {
        const existingIndex = children.findIndex((c) => c.href === report.href || c.label === report.label);
        if (existingIndex < 0) {
          children.push(report);
        } else {
          children[existingIndex].label = report.label;
          children[existingIndex].href = report.href;
        }
      }
    }

    return {
      ...menu,
      children,
    };
  });
};

function CompanySelector({
  companies,
  companyId,
  onOpenChange,
}: {
  companies: Company[];
  companyId: string | null;
  onOpenChange?: (open: boolean) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setCompanyId, isSingleCompany, activeCompany, activeCompanyLogoUrl } = useCompany();
  const selectedCompany = activeCompany ?? companies.find((c) => String(c.id) === String(companyId));

  if (isSingleCompany && selectedCompany) {
    return (
      <div className="flex w-full items-center gap-2.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-left shadow-xs">
        <CompanyLogo name={selectedCompany.name} logoUrl={activeCompanyLogoUrl} size="sm" />
        <div className="flex flex-col overflow-hidden text-left">
          <span className="text-[10px] uppercase font-semibold text-[var(--company-primary,#ed333b)]">Perusahaan</span>
          <span className="text-sm font-medium text-gray-900 truncate uppercase">{selectedCompany.name}</span>
        </div>
      </div>
    );
  }

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    onOpenChange?.(open);
  };

  const handleSelectCompany = (company: Company) => {
    if (String(company.id) === String(companyId)) {
      handleOpenChange(false);
      return;
    }

    AuthService.clearCachedCompanyAccess();
    queryClient.removeQueries({ queryKey: ['auth', 'permissions'] });
    queryClient.removeQueries({ queryKey: ['auth', 'sidebar'] });
    clearCompanyScopedQueries(queryClient);
    setCompanyId(String(company.id));
    handleOpenChange(false);
    const targetSlug = company.slug || company.id;
    router.push(`/dashboard/${targetSlug}`);
  };

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button className="flex w-full items-center justify-between gap-2 rounded-md border cursor-pointer border-gray-300 bg-white px-3 py-1.5 text-left shadow-xs hover:bg-gray-50 transition-colors">
          <div className="flex items-center gap-2.5 overflow-hidden text-left">
            <CompanyLogo
              name={selectedCompany?.name}
              logoUrl={selectedCompany?.company_preference?.logo_path || selectedCompany?.logo_url}
              size="sm"
            />
            <div className="flex flex-col overflow-hidden text-left">
              <span className="text-[10px] uppercase font-semibold text-[var(--company-primary,#ed333b)]">Perusahaan</span>
              <span className="font-medium text-gray-900 truncate uppercase">{selectedCompany ? selectedCompany.name : 'Pilih Perusahaan'}</span>
            </div>
          </div>
          <ChevronDown className={cn('h-4 w-4 shrink-0 text-gray-500 transition-transform', isOpen && 'rotate-180')} />
        </button>
      </PopoverTrigger>

      <PopoverContent className="w-64 p-2" align="start">
        <div className="max-h-72 overflow-y-auto space-y-1 text-left">
          {companies.map((company) => (
            <button
              key={company.id}
              onClick={() => handleSelectCompany(company)}
              className={cn('flex cursor-pointer w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-sm text-left hover:bg-gray-100', String(company.id) === String(companyId) && 'bg-gray-100')}
            >
              <span className="flex items-center gap-2 min-w-0">
                <CompanyLogo
                  name={company.name}
                  logoUrl={company.company_preference?.logo_path || company.logo_url}
                  size="sm"
                />
                <span className="uppercase text-left truncate">{company.name}</span>
              </span>
              {String(company.id) === String(companyId) && <Check className="h-4 w-4 shrink-0 text-primary" />}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

interface SidebarProps {
  isDesktopCollapsed?: boolean;
  onDesktopCollapsedChange?: (collapsed: boolean) => void;
  sidebarWidth?: number;
  onSidebarWidthChange?: (width: number) => void;
  isRtl?: boolean;
  onRtlChange?: (rtl: boolean) => void;
}

export function Sidebar({
  isDesktopCollapsed: controlledDesktopCollapsed,
  onDesktopCollapsedChange,
  sidebarWidth: controlledSidebarWidth,
  onSidebarWidthChange,
  isRtl: controlledRtl,
  onRtlChange,
}: SidebarProps = {}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { companyId, companies, activeCompany, activeCompanyLogoUrl } = useCompany();
  const collapsedLogoSrc =
    getParsedImageUrl(activeCompany?.company_preference?.logo_path || activeCompanyLogoUrl) ||
    '/wajira-logo.png';
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [internalDesktopCollapsed, setInternalDesktopCollapsed] = useState(() => {
    return readStoredSidebarCollapsed();
  });
  const [internalRtl, setInternalRtl] = useState(() => getStoredSidebarRtl(companyId));
  const isDesktopCollapsed = controlledDesktopCollapsed ?? internalDesktopCollapsed;
  const isRtl = controlledRtl ?? internalRtl;
  const handleRtlToggle = (nextRtl: boolean) => {
    if (controlledRtl === undefined) {
      setInternalRtl(nextRtl);
      setStoredSidebarRtl(nextRtl, companyId);
    }
    onRtlChange?.(nextRtl);
  };
  const [isHovered, setIsHovered] = useState(false);
  const [isCompanySelectorOpen, setIsCompanySelectorOpen] = useState(false);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const isExpanded = !isDesktopCollapsed || isHovered || isMobileOpen;

  const handleMouseEnter = () => {
    if (!isDesktopCollapsed) return;
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    if (!isDesktopCollapsed || isCompanySelectorOpen) return;
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHovered(false);
    }, 150);
  };

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setIsHovered(false);
  }, [router.asPath]);

  useEffect(() => {
    if (!isDesktopCollapsed) {
      setIsHovered(false);
    }
  }, [isDesktopCollapsed]);

  const [internalSidebarWidth, setInternalSidebarWidth] = useState(() => readStoredSidebarWidth());
  const sidebarWidth = controlledSidebarWidth ?? internalSidebarWidth;
  const isResizingRef = useRef(false);
  const startXRef = useRef(0);
  const startWidthRef = useRef(0);

  const { data: preferences } = useQuery({
    queryKey: ['settings', 'preference', companyId],
    queryFn: () => getPreferences(companyId as string),
    enabled: Boolean(companyId),
    staleTime: 5 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const updatePreferenceMutation = useMutation({
    mutationFn: (collapsed: boolean) => updatePreference(companyId as string, SIDEBAR_COLLAPSED_PREFERENCE_KEY, collapsed),
    onSuccess: (updatedPreferences, collapsed) => {
      queryClient.setQueryData<PreferenceItem[]>(['settings', 'preference', companyId], (current) => {
        if (updatedPreferences.length > 0) return updatedPreferences;

        const preference = { key: SIDEBAR_COLLAPSED_PREFERENCE_KEY, value: collapsed };
        if (!current) return [preference];

        const existingIndex = current.findIndex((item) => item.key === SIDEBAR_COLLAPSED_PREFERENCE_KEY);
        if (existingIndex < 0) return [...current, preference];

        return current.map((item, index) => (
          index === existingIndex ? preference : item
        ));
      });
    },
    onError: (error) => {
      console.warn(error);
    },
  });

  const setIsDesktopCollapsed = (collapsed: boolean) => {
    if (controlledDesktopCollapsed === undefined) {
      setInternalDesktopCollapsed(collapsed);
    }
    writeStoredSidebarCollapsed(collapsed);
    if (companyId) {
      updatePreferenceMutation.mutate(collapsed);
    }
    onDesktopCollapsedChange?.(collapsed);
  };

  const setSidebarWidth = useCallback((width: number) => {
    const clamped = Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, width));
    if (controlledSidebarWidth === undefined) {
      setInternalSidebarWidth(clamped);
    }
    writeStoredSidebarWidth(clamped);
    onSidebarWidthChange?.(clamped);
  }, [controlledSidebarWidth, onSidebarWidthChange]);

  const handleResizeMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isResizingRef.current = true;
    startXRef.current = e.clientX;
    startWidthRef.current = sidebarWidth;

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isResizingRef.current) return;
      const delta = moveEvent.clientX - startXRef.current;
      setSidebarWidth(isRtl ? startWidthRef.current - delta : startWidthRef.current + delta);
    };

    const onMouseUp = () => {
      isResizingRef.current = false;
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, [sidebarWidth, setSidebarWidth, isRtl]);

  const { menus, isLoading: isMenuLoading } = useCompanyMenu(companies);
  const slugQuery = router.query.slug;
  const slug = Array.isArray(slugQuery) ? slugQuery[0] : slugQuery || '';
  const visibleMenus = useMemo(() => ensureReportFallbackSidebarMenus(menus, slug), [menus, slug]);

  useEffect(() => {
    setIsMobileOpen(false);
  }, [router.asPath]);

  useEffect(() => {
    if (!preferences) return;

    const collapsedPreference = getPreferenceValue(preferences, SIDEBAR_COLLAPSED_PREFERENCE_KEY, undefined);
    if (collapsedPreference === undefined) return;

    const collapsed = parseBooleanPreference(collapsedPreference);
    if (collapsed === isDesktopCollapsed) return;

    if (controlledDesktopCollapsed === undefined) {
      setInternalDesktopCollapsed(collapsed);
      writeStoredSidebarCollapsed(collapsed);
      return;
    }

    onDesktopCollapsedChange?.(collapsed);
  }, [
    controlledDesktopCollapsed,
    isDesktopCollapsed,
    onDesktopCollapsedChange,
    preferences,
  ]);

  const sidebarContent = (
    <aside
      className={cn(
        "flex h-full w-full flex-col border-gray-200 text-left transition-colors duration-200 border-r",
        isRtl && "md:border-l md:border-r-0"
      )}
      style={{ backgroundColor: 'var(--company-sidebar-bg, var(--sidebar))' }}
    >
      <div className={cn("flex h-16 shrink-0 items-center border-b border-gray-200", !isExpanded ? "px-0 justify-center" : "px-4")}>
        <div className="flex w-full items-center gap-2">
          {!isExpanded ? (
            <div className="flex items-center justify-center w-full">
              <button
                onClick={() => setIsDesktopCollapsed(false)}
                className="p-2 rounded-md hover:bg-gray-200 text-gray-500 transition-colors cursor-pointer"
                aria-label="Expand Sidebar"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={collapsedLogoSrc}
                  alt={activeCompany?.name ? `Logo ${activeCompany.name}` : 'Wajira Logo'}
                  className="h-10 w-10 object-contain"
                  onError={(e) => {
                    e.currentTarget.src = '/wajira-logo.png';
                  }}
                />
              </button>
            </div>
          ) : (
            <>
              <CompanySelector
                companies={companies}
                companyId={companyId}
                onOpenChange={setIsCompanySelectorOpen}
              />

              <button
                onClick={() => setIsMobileOpen(false)}
                className="md:hidden ml-1 shrink-0 rounded-md p-1.5 text-gray-500 hover:bg-gray-200 transition-colors cursor-pointer"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className={cn("flex-1 overflow-y-auto py-6", !isExpanded ? "px-2" : "px-4")}>
        <div className="mb-4 flex items-center justify-between text-sm font-semibold text-gray-500">
          {isExpanded && <span className="uppercase text-xs tracking-wider text-left">Menu Utama</span>}
          <button
            onClick={() => {
              setIsDesktopCollapsed(!isDesktopCollapsed);
              setIsHovered(false);
            }}
            className={cn("hidden md:block p-1.5 rounded-md hover:bg-gray-200 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer", !isExpanded && "mx-auto")}
            aria-label="Toggle Sidebar"
            title={isDesktopCollapsed ? "Sematkan Sidebar (Buka Tetap)" : "Kecilkan Sidebar"}
          >
            {isDesktopCollapsed ? <PanelLeftOpen className="w-[18px] h-[18px]" /> : <PanelLeftClose className="w-[18px] h-[18px]" />}
          </button>
        </div>

        <TooltipProvider delayDuration={200}>
          <nav className="space-y-1 text-left">
            {isMenuLoading ? (
              <div className="space-y-2 animate-pulse px-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-8 rounded-md w-full"></div>
                ))}
              </div>
            ) : (
              visibleMenus.map((item, index) => (
                <SidebarNavItem key={index} item={item} isCollapsed={!isExpanded} isRtl={isRtl} />
              ))
            )}
          </nav>
        </TooltipProvider>
      </div>

      <div className={cn("shrink-0 border-t border-gray-200/80 py-3", !isExpanded ? "px-2 flex justify-center" : "px-4")}>
        <label
          htmlFor="sidebar-rtl-toggle"
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-[var(--company-primary)] transition-colors cursor-pointer select-none"
          title="Alihkan posisi sidebar (kiri/kanan)"
        >
          <input
            id="sidebar-rtl-toggle"
            type="checkbox"
            checked={isRtl}
            onChange={(e) => handleRtlToggle(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-[var(--company-primary,#ed333b)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--company-primary,#94a3b8)] cursor-pointer"
          />
          {isExpanded && <span>RTL</span>}
        </label>
      </div>
    </aside>
  );

  return (
    <>
      <button
        onClick={() => setIsMobileOpen(true)}
        className="md:hidden fixed mt-3 left-4 z-40 rounded-md border border-gray-200 bg-white p-2 shadow-xs text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div
        className={cn(
          "hidden md:flex h-full transition-[width] duration-300 ease-in-out",
          isDesktopCollapsed && isHovered
            ? cn("absolute top-0 bottom-0 z-30 shadow-xl", isRtl ? "right-0" : "left-0")
            : "relative"
        )}
        style={{ width: isExpanded ? sidebarWidth : 72 }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div className="flex-1 overflow-hidden h-full">
          {sidebarContent}
        </div>

        {!isDesktopCollapsed && (
          <div
            onMouseDown={handleResizeMouseDown}
            className={cn(
              "absolute top-0 bottom-0 w-1.5 cursor-col-resize z-10 group hover:bg-[color-mix(in_srgb,var(--company-primary)_25%,transparent)] transition-colors",
              isRtl ? "left-0" : "right-0"
            )}
            title="Geser untuk mengubah lebar sidebar"
          >
            <div
              className={cn(
                "absolute top-1/2 -translate-y-1/2 w-0.5 h-12 rounded-full bg-gray-300 group-hover:bg-[var(--company-primary)] transition-colors",
                isRtl ? "left-0" : "right-0"
              )}
            />
          </div>
        )}
      </div>

      {isMobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-primary/40 backdrop-blur-xs transition-opacity"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <div
        className={cn(
          'md:hidden fixed inset-y-0 left-0 z-50 w-72 transform transition-transform duration-300 ease-in-out',
          isMobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {sidebarContent}
      </div>
    </>
  );
}

function SidebarMenuLabel({ label, maxWidth }: { label: string; maxWidth?: number }) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const [overflowData, setOverflowData] = useState<{ isOverflow: boolean; distance: number }>({
    isOverflow: false,
    distance: 0,
  });

  useEffect(() => {
    const measure = () => {
      const container = containerRef.current;
      const inner = innerRef.current;
      if (!container || !inner) return;

      const containerWidth = container.getBoundingClientRect().width;
      const innerWidth = inner.getBoundingClientRect().width;

      // If container is collapsed, hidden or too small, disable marquee
      if (containerWidth < 60 || container.offsetParent === null) {
        setOverflowData({ isOverflow: false, distance: 0 });
        return;
      }

      const diff = innerWidth - containerWidth;

      if (diff > 4) {
        setOverflowData({ isOverflow: true, distance: diff });
      } else {
        setOverflowData({ isOverflow: false, distance: 0 });
      }
    };

    measure();
    // Re-measure on resize (e.g. when sidebar is resized)
    const handleResize = () => measure();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [label, maxWidth]);


  return (
    <span
      ref={containerRef}
      className="relative overflow-hidden block min-w-0 text-left w-full"
      style={{ maxWidth: maxWidth ?? '100%' }}
    >
      <span
        ref={innerRef}
        className={cn(
          "inline-block whitespace-nowrap text-left",
          overflowData.isOverflow && "animate-[sidebar-marquee_6s_linear_infinite]"
        )}
        style={
          overflowData.isOverflow
            ? ({ ['--marquee-distance' as string]: `-${overflowData.distance}px` } as React.CSSProperties)
            : undefined
        }
      >
        {label}
      </span>
    </span>
  );
}


function SidebarNavItem({ item, isCollapsed, isRtl }: { item: MenuItem; isCollapsed?: boolean; isRtl?: boolean }) {
  const router = useRouter();

  const isActiveRoute = (href?: string, exact?: boolean) => {
    if (!href) return false;
    const currentPath = router.asPath.split('?')[0];
    if (exact) {
      return currentPath === href;
    }
    if (currentPath === href || currentPath.startsWith(`${href}/`)) {
      return true;
    }
    if (href.endsWith('/transaksi/pembelian-unit')) {
      if (
        currentPath.includes('/transaksi/refund-beli') ||
        currentPath.includes('/transaksi/pembelian-unit')
      ) {
        return true;
      }
    }
    if (href.endsWith('/transaksi/penjualan-unit')) {
      if (
        currentPath.includes('/transaksi/refund-jual') ||
        currentPath.includes('/transaksi/penjualan-unit')
      ) {
        return true;
      }
    }
    return false;
  };

  const hasActiveChild = (menuItem: MenuItem): boolean => {
    if (menuItem.href && isActiveRoute(menuItem.href, menuItem.exact)) {
      return true;
    }
    if (menuItem.children) {
      return menuItem.children.some(hasActiveChild);
    }
    return false;
  };

  const isChildActive = item.children?.some(hasActiveChild) || false;
  const isSelfActive = item.href ? isActiveRoute(item.href, item.exact) : false;

  const [open, setOpen] = useState(isChildActive || false);

  useEffect(() => {
    if (isChildActive && !isCollapsed) {
      setOpen(true);
    }
  }, [isChildActive, isCollapsed]);

  const handleToggle = () => {
    if (isChildActive && !isCollapsed) return;
    setOpen(!open);
  };

  if (!item.children && item.href) {
    const linkElement = (
      <Link
        href={item.href}
        className={cn(
          'flex items-center justify-start text-left rounded-md py-[9px] text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          isCollapsed ? 'w-10 h-10 justify-center p-0' : 'w-full px-3',
          isSelfActive ? 'sidebar-menu-primary' : 'text-slate-600 sidebar-nav-hover',
        )}
        aria-current={isSelfActive ? 'page' : undefined}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1 text-left justify-start">
          {item.icon && <item.icon className={cn("w-[18px] h-[18px] shrink-0 transition-colors", isSelfActive ? "text-white" : "text-slate-500")} />}
          {!isCollapsed && <SidebarMenuLabel label={item.label} />}
        </div>
      </Link>
    );

    return (
      <div className={cn("w-full text-left", isCollapsed && "flex justify-center mb-1")}>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className={cn("inline-block text-left", isCollapsed ? "w-auto" : "w-full")}>
              {linkElement}
            </span>
          </TooltipTrigger>
          <TooltipContent side={isRtl ? 'left' : 'right'} className="max-w-xs rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-md">
            {item.description?.trim() || item.label}
          </TooltipContent>
        </Tooltip>
      </div>
    );
  }

  const buttonElement = (
    <button
      onClick={handleToggle}
      className={cn(
        'flex items-center justify-between text-left rounded-md py-[9px] text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer',
        isCollapsed ? 'w-10 h-10 justify-center p-0' : 'w-full px-3',
        isChildActive ? 'sidebar-parent-active' : 'text-slate-600 sidebar-nav-hover',
      )}
    >
      <div className={cn("flex items-center gap-3 min-w-0 flex-1", isCollapsed ? "text-center justify-center" : "text-left justify-start")}>
        {item.icon && <item.icon className={cn("w-[18px] h-[18px] shrink-0 transition-colors", isChildActive ? "text-[var(--company-primary,#ed333b)]" : "text-slate-500")} />}
        {!isCollapsed && <SidebarMenuLabel label={item.label} />}
      </div>
      {!isCollapsed && item.children && (
        <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform duration-200 ml-1', open && 'rotate-180', isChildActive ? 'text-[var(--company-primary,#ed333b)]' : 'text-slate-400')} />
      )}
    </button>
  );

  return (
    <div className={cn("w-full text-left", isCollapsed && "flex justify-center mb-1")}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className={cn("inline-block text-left", isCollapsed ? "w-auto" : "w-full")}>
            {buttonElement}
          </span>
        </TooltipTrigger>
        <TooltipContent side={isRtl ? 'left' : 'right'} className="max-w-xs rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-md">
          {item.description?.trim() || item.label}
        </TooltipContent>
      </Tooltip>

      {item.children && open && !isCollapsed && (
        <div className="relative mt-1 ml-[22px] space-y-1 text-left">
          <div className="absolute left-0 top-0 bottom-0 w-px bg-slate-200" />

          {item.children.map((child, idx) => (
            <SidebarSubNavItem
              key={idx}
              item={child}
              isActiveRoute={isActiveRoute}
              hasActiveChild={hasActiveChild}
              isRtl={isRtl}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SidebarSubNavItem({
  item,
  isActiveRoute,
  hasActiveChild,
  isRtl,
}: {
  item: MenuItem;
  isActiveRoute: (href?: string, exact?: boolean) => boolean;
  hasActiveChild: (menuItem: MenuItem) => boolean;
  isRtl?: boolean;
}) {
  const isSubChildActive = item.children?.some(hasActiveChild) || false;
  const [open, setOpen] = useState(isSubChildActive);

  useEffect(() => {
    if (isSubChildActive) {
      setOpen(true);
    }
  }, [isSubChildActive]);

  if (!item.children) {
    const active = isActiveRoute(item.href, item.exact);
    const subLink = (
      <Link
        href={item.href || '#'}
        className={cn(
          'group relative ml-1 flex items-center justify-start text-left rounded-md pl-3 pr-2 py-2 text-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary overflow-hidden w-full',
          active ? 'sidebar-menu-primary' : 'text-slate-600 sidebar-nav-hover',
        )}
        aria-current={active ? 'page' : undefined}
      >
        <SidebarMenuLabel label={item.label} />
      </Link>
    );

    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-block w-full text-left">
            {subLink}
          </span>
        </TooltipTrigger>
        <TooltipContent side={isRtl ? 'left' : 'right'} className="max-w-xs rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-md">
          {item.description?.trim() || item.label}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div className="ml-1 w-full text-left">
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-block w-full text-left">
            <button
              onClick={() => setOpen(!open)}
              className={cn(
                'flex w-full items-center justify-between text-left rounded-md pl-3 pr-2 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer',
                isSubChildActive ? 'sidebar-parent-active' : 'text-slate-600 sidebar-nav-hover',
              )}
            >
              <span className="min-w-0 flex-1 truncate text-left"><SidebarMenuLabel label={item.label} /></span>
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform duration-200 ml-1 shrink-0', open && 'rotate-180', isSubChildActive ? 'text-[var(--company-primary,#ed333b)]' : 'text-slate-400')} />
            </button>
          </span>
        </TooltipTrigger>
        <TooltipContent side={isRtl ? 'left' : 'right'} className="max-w-xs rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-md">
          {item.description?.trim() || item.label}
        </TooltipContent>
      </Tooltip>

      {open && (
        <div className="relative mt-1 ml-3 space-y-1 text-left">
          <div className="absolute left-0 top-0 bottom-0 w-px bg-slate-200" />
          {item.children.map((subChild, idx) => {
            const active = isActiveRoute(subChild.href, subChild.exact);
            const childLink = (
              <Link
                key={idx}
                href={subChild.href || '#'}
                className={cn(
                  'group relative ml-2 flex items-center justify-start text-left rounded-md pl-3 pr-2 py-2 text-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary overflow-hidden w-full',
                  active ? 'sidebar-menu-primary' : 'text-slate-600 sidebar-nav-hover',
                )}
                aria-current={active ? 'page' : undefined}
              >
                <SidebarMenuLabel label={subChild.label} />
              </Link>
            );

            return (
              <Tooltip key={idx}>
                <TooltipTrigger asChild>
                  <span className="inline-block w-full text-left">
                    {childLink}
                  </span>
                </TooltipTrigger>
                <TooltipContent side={isRtl ? 'left' : 'right'} className="max-w-xs rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-md">
                  {subChild.description?.trim() || subChild.label}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      )}
    </div>
  );
}
