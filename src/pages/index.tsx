import { useEffect, useState } from "react"
import Head from "next/head"
import Link from "next/link"
import { AlertTriangle, ArrowRight, BarChart3, Building2, Globe, LayoutDashboard, Mail, MapPin, Phone, Shield } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { fetchCompanyPreferenceByDomain, type PublicCompanyPreference } from "@/services/company.service"

const DEFAULT_PALETTE = {
  primary: "#ed333b",
  secondary: "#dc2626",
  accent: "#fb923c",
} as const

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/

function sanitizeHex(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback
  const trimmed = value.trim()
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback
}

export default function Home() {
  const [mounted, setMounted] = useState(false)
  const [preference, setPreference] = useState<PublicCompanyPreference | null>(null)
  const [isLoadingPref, setIsLoadingPref] = useState(true)

  useEffect(() => {
    setMounted(true)

    const params = new URLSearchParams(window.location.search)
    const domainParam = params.get("domain")?.trim()
    const currentDomain = domainParam || window.location.hostname

    let active = true
    setIsLoadingPref(true)

    fetchCompanyPreferenceByDomain(currentDomain)
      .then((result) => {
        if (!active) return
        setPreference(result)
      })
      .finally(() => {
        if (active) setIsLoadingPref(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (typeof document === "undefined") return
    const primary = sanitizeHex(preference?.primary_color, DEFAULT_PALETTE.primary)
    const secondary = sanitizeHex(preference?.secondary_color, DEFAULT_PALETTE.secondary)
    const accent = sanitizeHex(preference?.accent_color, DEFAULT_PALETTE.accent)

    const root = document.documentElement
    root.style.setProperty("--company-primary", primary)
    root.style.setProperty("--company-secondary", secondary)
    root.style.setProperty("--company-accent", accent)
    root.style.setProperty(
      "--company-gradient",
      `linear-gradient(to right, ${primary} 0%, ${accent} 50%, ${secondary} 100%)`,
    )
  }, [preference?.primary_color, preference?.secondary_color, preference?.accent_color])

  if (!mounted) return null

  const appName = preference?.app_name || preference?.legal_name || "Wajira Dashboard"
  const legalName = preference?.legal_name || preference?.company?.description || "Wajira Logistics & Enterprise"
  const tagline = preference?.tagline || "Sistem Manajemen Operasional & Keuangan Terintegrasi"
  const heroTitle = preference?.landing_title || appName
  const heroSubtitle =
    preference?.landing_subtitle ||
    preference?.description ||
    "Sistem dashboard internal yang modern dan responsif untuk memantau performa keuangan, penjualan, dan operasional perusahaan Anda secara waktu nyata."
  const logoSrc = preference?.logo_url || preference?.logo_path || "/wajira-logo.png"
  const footerBgSrc =
    preference?.landing_background_url ||
    preference?.landing_background_path ||
    "/wajira-footer-design.png"

  const locationText = [preference?.address, preference?.city, preference?.province].filter(Boolean).join(", ")
  const hasCompanyDetails = Boolean(
    preference &&
      (preference.legal_name || preference.email || preference.phone || preference.whatsapp || locationText || preference.domain),
  )

  return (
    <>
      <Head>
        <meta name="robots" content="noindex, nofollow" />
        <title>{preference?.meta_title || appName}</title>
        {preference?.meta_description ? (
          <meta name="description" content={preference.meta_description} />
        ) : null}
      </Head>

      <div className="relative min-h-screen bg-gradient-to-b from-background to-slate-50/70 pb-40 flex flex-col">
        {/* ================= HEADER ================= */}
        <header className="relative z-[100] border-b border-slate-200/80 bg-white/85 backdrop-blur-sm">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white p-1.5 shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logoSrc}
                  alt={legalName}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900 sm:text-base">{legalName}</p>
                <p className="truncate text-xs text-slate-500">{tagline}</p>
              </div>
            </div>

            <Link href="/dashboard" className="shrink-0">
              <Button size="sm" className="btn-primary! rounded-full px-5 shadow-xs">
                Masuk ke Dashboard
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </header>

        {/* ================= HERO ================= */}
        <main className="relative z-[100] mx-auto w-full max-w-7xl px-6 py-16 sm:py-24 flex-1 flex flex-col items-center justify-center">
          {preference?.maintenance_mode ? (
            <div className="mb-8 flex w-full max-w-3xl items-start gap-3 rounded-md border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-800 shadow-xs">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>
                {preference.maintenance_message ||
                  "Sistem sedang dalam pemeliharaan terjadwal. Beberapa layanan mungkin mengalami gangguan sementara."}
              </p>
            </div>
          ) : null}
          <section className="mx-auto max-w-4xl text-center space-y-6">
            {isLoadingPref ? (
              <div className="flex flex-col items-center gap-3">
                <Skeleton className="h-6 w-48 rounded-full" />
                <Skeleton className="h-12 w-80 sm:w-[460px]" />
                <Skeleton className="h-16 w-full max-w-2xl" />
              </div>
            ) : (
              <>
                <div className="flex justify-center">
                  <Badge
                    variant="outline"
                    className="rounded-full border-slate-200 bg-white px-3.5 py-1 text-xs font-medium text-slate-700 shadow-xs"
                  >
                    <span
                      className="mr-2 inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: "var(--company-primary)" }}
                    />
                    {tagline}
                  </Badge>
                </div>

                <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">
                  {heroTitle}
                </h1>

                <p className="mx-auto max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
                  {heroSubtitle}
                </p>

                {preference?.description && preference.landing_subtitle ? (
                  <p className="mx-auto max-w-2xl text-sm text-slate-500 leading-relaxed">
                    {preference.description}
                  </p>
                ) : null}

                <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
                  <Link href="/dashboard">
                    <Button size="lg" className="btn-primary! h-12 px-8 text-base rounded-full shadow-md hover:shadow-lg transition-all gap-2 w-full sm:w-auto">
                      Masuk ke Dashboard
                      <ArrowRight className="h-5 w-5" />
                    </Button>
                  </Link>
                </div>
              </>
            )}
          </section>

          {/* ================= COMPANY DETAILS (FROM PREFERENCE) ================= */}
          {hasCompanyDetails && preference ? (
            <section className="mt-14 w-full">
              <Card className="rounded-md border border-slate-200 bg-white/90 p-6 shadow-xs backdrop-blur-sm">
                <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Informasi Perusahaan</h2>
                    <p className="text-xs text-slate-500">
                      Identitas resmi dan kontak layanan berdasarkan preferensi domain aktif
                    </p>
                  </div>
                  {preference.domain ? (
                    <Badge
                      variant="outline"
                      className="w-fit rounded-full border-slate-200 bg-slate-50 px-3 py-0.5 text-xs font-medium text-slate-700"
                    >
                      <Globe className="mr-1.5 h-3 w-3" style={{ color: "var(--company-primary)" }} />
                      {preference.domain}
                    </Badge>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-md border border-slate-200/80 bg-slate-50/60 p-3.5">
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                      <Building2 className="h-3.5 w-3.5" style={{ color: "var(--company-primary)" }} />
                      <span>Entitas Perusahaan</span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900">{legalName}</p>
                  </div>

                  {preference.email ? (
                    <div className="rounded-md border border-slate-200/80 bg-slate-50/60 p-3.5">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                        <Mail className="h-3.5 w-3.5" style={{ color: "var(--company-primary)" }} />
                        <span>Email Resmi</span>
                      </div>
                      <a
                        href={`mailto:${preference.email}`}
                        className="mt-1.5 block truncate text-sm font-semibold text-slate-900 hover:underline"
                      >
                        {preference.email}
                      </a>
                    </div>
                  ) : null}

                  {(preference.phone || preference.whatsapp) ? (
                    <div className="rounded-md border border-slate-200/80 bg-slate-50/60 p-3.5">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                        <Phone className="h-3.5 w-3.5" style={{ color: "var(--company-primary)" }} />
                        <span>Telepon / WhatsApp</span>
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-slate-900 tabular-nums">
                        {preference.phone || preference.whatsapp}
                      </p>
                    </div>
                  ) : null}

                  {locationText ? (
                    <div className="rounded-md border border-slate-200/80 bg-slate-50/60 p-3.5">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                        <MapPin className="h-3.5 w-3.5" style={{ color: "var(--company-primary)" }} />
                        <span>Alamat</span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-slate-800">{locationText}</p>
                    </div>
                  ) : null}
                </div>
              </Card>
            </section>
          ) : null}

          {/* ================= FEATURES ================= */}
          <section className="mt-12 grid gap-6 md:grid-cols-3 w-full">
            <Card className="rounded-md border border-slate-200/80 p-6 shadow-xs hover:shadow-sm transition-all duration-200 bg-white/85 backdrop-blur-sm">
              <div
                className="h-11 w-11 rounded-md flex items-center justify-center mb-4"
                style={{ backgroundColor: "color-mix(in srgb, var(--company-primary) 12%, transparent)" }}
              >
                <LayoutDashboard className="h-5 w-5" style={{ color: "var(--company-primary)" }} />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">
                Dashboard Terpusat
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Seluruh data keuangan, inventaris, dan pengiriman ditampilkan dalam satu panel yang rapi dan mudah dipahami.
              </p>
            </Card>

            <Card className="rounded-md border border-slate-200/80 p-6 shadow-xs hover:shadow-sm transition-all duration-200 bg-white/85 backdrop-blur-sm">
              <div
                className="h-11 w-11 rounded-md flex items-center justify-center mb-4"
                style={{ backgroundColor: "color-mix(in srgb, var(--company-primary) 12%, transparent)" }}
              >
                <BarChart3 className="h-5 w-5" style={{ color: "var(--company-primary)" }} />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">
                Ringkasan & Visualisasi
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Grafik tren dan indikator kinerja membantu manajemen mengambil keputusan berbasis data secara cepat dan akurat.
              </p>
            </Card>

            <Card className="rounded-md border border-slate-200/80 p-6 shadow-xs hover:shadow-sm transition-all duration-200 bg-white/85 backdrop-blur-sm">
              <div
                className="h-11 w-11 rounded-md flex items-center justify-center mb-4"
                style={{ backgroundColor: "color-mix(in srgb, var(--company-primary) 12%, transparent)" }}
              >
                <Shield className="h-5 w-5" style={{ color: "var(--company-primary)" }} />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">
                Sistem Internal Aman
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Dirancang khusus untuk operasional perusahaan dengan kontrol akses berbasis peran dan isolasi data yang aman.
              </p>
            </Card>
          </section>
        </main>

        {/* ================= FIXED FOOTER IMAGE ================= */}
        <div className="fixed bottom-0 left-0 w-full pointer-events-none z-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={footerBgSrc}
            alt={`Ilustrasi ${legalName}`}
            className="w-full h-auto object-cover max-h-[90vh] mb-1 sm:max-h-[60vh] pointer-events-auto select-none"
            draggable={false}
          />
        </div>
      </div>
    </>
  )
}
