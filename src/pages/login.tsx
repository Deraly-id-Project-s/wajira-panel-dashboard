import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { AlertCircle, AlertTriangle, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LoadingState } from '@/components/ui/loading-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useLogin } from '@/features/auth/hooks/use-login';
import { getAccessToken, checkTokenValidity, removeAccessToken } from '@/lib/auth/token';
import { clearStoredCompanyId, clearStoredPermissions } from '@/lib/session/storage';
import { getParsedImageUrl } from '@/lib/utils/image';
import { fetchCompanyPreferenceByDomain, type PublicCompanyPreference } from '@/services/company.service';

const DEFAULT_PALETTE = {
  primary: '#ed333b',
  secondary: '#dc2626',
  accent: '#fb923c',
} as const;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeHex(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

export default function LoginPage() {
  const router = useRouter();
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isLoadingPref, setIsLoadingPref] = useState(true);
  const [preference, setPreference] = useState<PublicCompanyPreference | null>(null);

  const { login, isLoading, error } = useLogin();

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const domainParam = params.get('domain')?.trim();
    const currentDomain = domainParam || window.location.hostname;

    setIsLoadingPref(true);
    fetchCompanyPreferenceByDomain(currentDomain)
      .then((result) => {
        if (active) setPreference(result);
      })
      .finally(() => {
        if (active) setIsLoadingPref(false);
      });

    async function checkAuth() {
      const token = getAccessToken();
      if (!token) {
        if (active) setIsCheckingAuth(false);
        return;
      }

      try {
        const status = await checkTokenValidity();
        if (status === 'valid') {
          router.back();
        } else {
          removeAccessToken();
          clearStoredCompanyId();
          clearStoredPermissions();
          if (active) setIsCheckingAuth(false);
        }
      } catch {
        if (active) setIsCheckingAuth(false);
      }
    }

    checkAuth();

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const primary = sanitizeHex(preference?.primary_color, DEFAULT_PALETTE.primary);
    const secondary = sanitizeHex(preference?.secondary_color, DEFAULT_PALETTE.secondary);
    const accent = sanitizeHex(preference?.accent_color, DEFAULT_PALETTE.accent);

    const root = document.documentElement;
    root.style.setProperty('--company-primary', primary);
    root.style.setProperty('--company-secondary', secondary);
    root.style.setProperty('--company-accent', accent);
    root.style.setProperty(
      '--company-gradient',
      `linear-gradient(to right, ${primary} 0%, ${accent} 50%, ${secondary} 100%)`,
    );
  }, [preference?.primary_color, preference?.secondary_color, preference?.accent_color]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();

    try {
      const response = await login({ login: userId, email: userId, password });
      if (response?.status) {
        window.location.href = '/select-company';
      }
    } catch {
      // Error is handled by useLogin and accessible via `error` state
    }
  }

  if (isCheckingAuth) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-white">
        <LoadingState variant="page" text="Memeriksa sesi..." />
      </div>
    );
  }

  const appName = preference?.app_name || preference?.legal_name || 'WAJIRA DASH';
  const legalName = preference?.legal_name || 'Wajira Logistics & Enterprise';
  const logoSrc = getParsedImageUrl(preference?.logo_path || preference?.logo_url) || '/wajira-logo.png';
  const bgSrc = getParsedImageUrl(preference?.landing_background_path || preference?.landing_background_url);

  return (
    <>
      <title>{`${appName}: Masuk ke Akun Pengguna`}</title>

      <div className="flex min-h-screen font-sans animate-in fade-in duration-300">
        {/* Left Side - Login Form */}
        <div className="flex w-full lg:w-1/2 items-center justify-center bg-white px-4">
          <div className="flex flex-col items-start bg-white rounded-md border border-slate-200 shadow-sm p-6 gap-6 w-full max-w-[400px]">
            {/* Header */}
            <div className="flex flex-col gap-2 w-full">
              {isLoadingPref ? (
                <div className="flex items-center gap-2 pb-1">
                  <Skeleton className="h-6 w-6 rounded-md" />
                  <Skeleton className="h-4 w-40" />
                </div>
              ) : preference?.legal_name ? (
                <div className="flex items-center gap-2 pb-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logoSrc} alt={legalName} className="h-6 w-6 object-contain" />
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--company-primary,#ed333b)]">
                    {legalName}
                  </span>
                </div>
              ) : null}
              <h1 className="text-base font-semibold leading-6 text-slate-900">Masuk ke Akun Pengguna</h1>
              <p className="text-sm font-normal leading-5 text-slate-500">
                Masukkan User ID atau email dan kata sandi di bawah ini untuk masuk ke akun Anda.
              </p>
            </div>

            <form onSubmit={handleLogin} className="flex flex-col gap-4 w-full">
              {preference?.maintenance_mode ? (
                <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    {preference.maintenance_message ||
                      'Sistem sedang dalam pemeliharaan terjadwal. Beberapa layanan mungkin terganggu sementara.'}
                  </span>
                </div>
              ) : null}

              {/* Error Message Display */}
              {error && (
                <div className="flex items-center gap-2 p-3 text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-md">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* User ID Field */}
              <div className="flex flex-col gap-1.5 w-full">
                <label htmlFor="userId" className="text-sm font-medium leading-5 text-slate-900">
                  User ID / Email
                </label>
                <Input
                  id="userId"
                  type="text"
                  placeholder="Masukkan User ID atau email"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-200 rounded-md shadow-xs text-sm"
                  required
                />
              </div>

              {/* Password Field */}
              <div className="flex flex-col gap-1.5 w-full">
                <div className="flex items-center justify-between w-full">
                  <label htmlFor="password" className="text-sm font-medium leading-5 text-slate-900">
                    Kata Sandi
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-medium text-slate-600 hover:text-[var(--company-primary,#ed333b)] transition-colors"
                  >
                    Lupa Kata Sandi?
                  </Link>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Masukkan kata sandi"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-9 px-3 pr-10 border border-slate-200 rounded-md shadow-xs text-sm"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-900 cursor-pointer"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Login Button */}
              <div className="flex flex-col gap-3 w-full mt-2">
                <Button type="submit" disabled={isLoading} className="btn-primary! w-full">
                  {isLoading ? 'Memuat...' : 'Masuk'}
                </Button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Side - Dynamic Brand Gradient & Logo */}
        <div className="hidden lg:flex lg:w-1/2 items-center justify-center relative overflow-hidden bg-[#F5F6F8]">
          {!isLoadingPref && bgSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={bgSrc}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover opacity-20 pointer-events-none select-none"
            />
          ) : null}
          <div
            className="absolute inset-0 z-0 pointer-events-none opacity-85"
            style={{
              background:
                'radial-gradient(circle at 85% 10%, var(--company-primary) 0%, var(--company-accent) 28%, transparent 65%), radial-gradient(circle at 80% 90%, var(--company-secondary) 0%, var(--company-primary) 30%, transparent 70%)',
            }}
          />

          <div className="relative z-10 flex items-center justify-center w-[360px] h-[360px] animate-fade-in">
            {isLoadingPref ? (
              <Skeleton className="h-64 w-64 rounded-2xl bg-white/40" />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={logoSrc}
                alt={legalName}
                className="max-h-full max-w-full object-contain drop-shadow-lg"
              />
            )}
          </div>
        </div>
      </div>
    </>
  );
}
