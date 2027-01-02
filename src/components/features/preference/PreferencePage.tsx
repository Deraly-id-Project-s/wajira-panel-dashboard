import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Palette, RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { SectionCard } from '@/components/common/SectionCard';
import { SkeletonBlock } from '@/components/common/SkeletonBlock';
import { Button } from '@/components/ui/button';
import { FileInput } from '@/components/ui/file-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useCompany } from '@/contexts/CompanyContext';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import { getParsedImageUrl } from '@/lib/utils/image';
import {
  getCompanyPreference,
  updateCompanyPreference,
  type CompanyPreferenceFormPayload,
} from '@/services/company-preference.service';
import { clearCachedUserCompanies } from '@/services/company.service';
import { getApiErrorMessage } from '@/utils/apiErrorHandler';

const DEFAULT_COLORS = {
  primary_color: '#ED333B',
  secondary_color: '#DC2626',
  accent_color: '#FB923C',
  sidebar_color: '#F8FAFC',
  topbar_color: '#FFFFFF',
};

function ColorField({
  id,
  label,
  value,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (next: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-medium text-slate-700">
        {label}
      </Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#ED333B'}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          disabled={disabled}
          className="h-9 w-11 shrink-0 cursor-pointer rounded-md border border-slate-200 bg-white p-1 disabled:cursor-not-allowed"
          aria-label={label}
        />
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#ED333B"
          maxLength={7}
          disabled={disabled}
          className="h-9 font-mono text-xs uppercase"
        />
      </div>
    </div>
  );
}

export function PreferencePage() {
  const queryClient = useQueryClient();
  const { companyId, loadCompanies } = useCompany();
  const { hasPermission } = usePermissionGuard();
  const canEdit = hasPermission('settings:edit');

  const [formState, setFormState] = useState<CompanyPreferenceFormPayload>({
    app_name: '',
    legal_name: '',
    tagline: '',
    description: '',
    ...DEFAULT_COLORS,
    sidebar_opacity: 1,
    topbar_opacity: 0.95,
    email: '',
    phone: '',
    whatsapp: '',
    address: '',
    city: '',
    province: '',
    maintenance_mode: false,
    maintenance_message: '',
    logo: null,
    landing_background: null,
  });

  const { data: preference, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ['settings', 'company-preference', companyId],
    queryFn: () => getCompanyPreference(companyId as string),
    enabled: Boolean(companyId),
    staleTime: 60 * 1000,
    retry: 1,
  });

  useEffect(() => {
    if (!preference) return;
    setFormState({
      app_name: preference.app_name || '',
      legal_name: preference.legal_name || '',
      tagline: preference.tagline || '',
      description: preference.description || '',
      primary_color: preference.primary_color || DEFAULT_COLORS.primary_color,
      secondary_color: preference.secondary_color || DEFAULT_COLORS.secondary_color,
      accent_color: preference.accent_color || DEFAULT_COLORS.accent_color,
      sidebar_color: preference.sidebar_color || DEFAULT_COLORS.sidebar_color,
      topbar_color: preference.topbar_color || DEFAULT_COLORS.topbar_color,
      sidebar_opacity:
        preference.sidebar_opacity !== undefined && preference.sidebar_opacity !== null
          ? Number(preference.sidebar_opacity)
          : 1,
      topbar_opacity:
        preference.topbar_opacity !== undefined && preference.topbar_opacity !== null
          ? Number(preference.topbar_opacity)
          : 0.95,
      email: preference.email || '',
      phone: preference.phone || '',
      whatsapp: preference.whatsapp || '',
      address: preference.address || '',
      city: preference.city || '',
      province: preference.province || '',
      maintenance_mode: Boolean(preference.maintenance_mode),
      maintenance_message: preference.maintenance_message || '',
      logo: null,
      landing_background: null,
    });
  }, [preference]);

  const updateMutation = useMutation({
    mutationFn: (payload: CompanyPreferenceFormPayload) =>
      updateCompanyPreference(companyId as string, payload),
    onSuccess: async () => {
      clearCachedUserCompanies();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['settings', 'company-preference', companyId] }),
        loadCompanies({ forceRefresh: true }),
      ]);
      toast.success('Preferensi perusahaan berhasil disimpan.');
    },
    onError: (err: any) => {
      toast.error(getApiErrorMessage(err) || 'Gagal menyimpan preferensi perusahaan.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !canEdit || updateMutation.isPending) return;
    updateMutation.mutate(formState);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Preferensi Perusahaan"
          subtitle="Kelola identitas, pallet warna, logo, serta tampilan sidebar dan topbar perusahaan"
        />
        <SkeletonBlock variant="section" count={4} />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Preferensi Perusahaan"
          subtitle="Kelola identitas, pallet warna, logo, serta tampilan sidebar dan topbar perusahaan"
        />
        <EmptyState
          variant="error"
          title="Preferensi perusahaan belum dapat dimuat"
          description="Terjadi kendala saat mengambil data preferensi perusahaan. Muat ulang untuk mencoba kembali."
          actionLabel="Muat Ulang"
          onAction={() => void refetch()}
        />
      </div>
    );
  }

  const currentLogoUrl = getParsedImageUrl(preference?.logo_path || preference?.logo_url);
  const currentBgUrl = getParsedImageUrl(
    preference?.landing_background_path || preference?.landing_background_url,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Preferensi Perusahaan"
        subtitle="Kelola identitas, pallet warna, logo, serta tampilan sidebar dan topbar perusahaan"
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => void refetch()}
            disabled={isRefetching || updateMutation.isPending}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${isRefetching ? 'animate-spin' : ''}`} />
            Muat Ulang
          </Button>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <SectionCard
          title="Identitas & Profil Perusahaan"
          description="Informasi resmi yang ditampilkan pada halaman landing, login, dan header aplikasi"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pref-legal-name" className="text-xs font-medium text-slate-700">
                Nama Legal Perusahaan
              </Label>
              <Input
                id="pref-legal-name"
                value={formState.legal_name ?? ''}
                onChange={(e) => setFormState((prev) => ({ ...prev, legal_name: e.target.value }))}
                placeholder="Contoh: PT Wajira Morindo"
                disabled={!canEdit || updateMutation.isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pref-app-name" className="text-xs font-medium text-slate-700">
                Nama Aplikasi / Dashboard
              </Label>
              <Input
                id="pref-app-name"
                value={formState.app_name ?? ''}
                onChange={(e) => setFormState((prev) => ({ ...prev, app_name: e.target.value }))}
                placeholder="Contoh: Wajira Morindo Dashboard"
                disabled={!canEdit || updateMutation.isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pref-tagline" className="text-xs font-medium text-slate-700">
                Tagline
              </Label>
              <Input
                id="pref-tagline"
                value={formState.tagline ?? ''}
                onChange={(e) => setFormState((prev) => ({ ...prev, tagline: e.target.value }))}
                placeholder="Slogan singkat perusahaan"
                disabled={!canEdit || updateMutation.isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pref-email" className="text-xs font-medium text-slate-700">
                Email Resmi
              </Label>
              <Input
                id="pref-email"
                type="email"
                value={formState.email ?? ''}
                onChange={(e) => setFormState((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="contoh@perusahaan.com"
                disabled={!canEdit || updateMutation.isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pref-phone" className="text-xs font-medium text-slate-700">
                Telepon
              </Label>
              <Input
                id="pref-phone"
                value={formState.phone ?? ''}
                onChange={(e) => setFormState((prev) => ({ ...prev, phone: e.target.value }))}
                placeholder="081234567890"
                disabled={!canEdit || updateMutation.isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pref-city" className="text-xs font-medium text-slate-700">
                Kota / Kabupaten
              </Label>
              <Input
                id="pref-city"
                value={formState.city ?? ''}
                onChange={(e) => setFormState((prev) => ({ ...prev, city: e.target.value }))}
                placeholder="Contoh: Jakarta Utara"
                disabled={!canEdit || updateMutation.isPending}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="pref-description" className="text-xs font-medium text-slate-700">
                Deskripsi Perusahaan
              </Label>
              <Textarea
                id="pref-description"
                rows={3}
                value={formState.description ?? ''}
                onChange={(e) => setFormState((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Deskripsi singkat aktivitas bisnis perusahaan"
                disabled={!canEdit || updateMutation.isPending}
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Pallet Warna, Sidebar & Topbar"
          description="Warna merek dan transparansi latar sidebar maupun topbar dashboard"
          action={<Palette className="h-4 w-4 text-slate-400" />}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <ColorField
              id="pref-primary-color"
              label="Warna Utama (Primary)"
              value={formState.primary_color ?? DEFAULT_COLORS.primary_color}
              disabled={!canEdit || updateMutation.isPending}
              onChange={(val) => setFormState((prev) => ({ ...prev, primary_color: val }))}
            />
            <ColorField
              id="pref-secondary-color"
              label="Warna Sekunder (Secondary)"
              value={formState.secondary_color ?? DEFAULT_COLORS.secondary_color}
              disabled={!canEdit || updateMutation.isPending}
              onChange={(val) => setFormState((prev) => ({ ...prev, secondary_color: val }))}
            />
            <ColorField
              id="pref-accent-color"
              label="Warna Aksen (Accent)"
              value={formState.accent_color ?? DEFAULT_COLORS.accent_color}
              disabled={!canEdit || updateMutation.isPending}
              onChange={(val) => setFormState((prev) => ({ ...prev, accent_color: val }))}
            />
            <ColorField
              id="pref-sidebar-color"
              label="Warna Latar Sidebar"
              value={formState.sidebar_color ?? DEFAULT_COLORS.sidebar_color}
              disabled={!canEdit || updateMutation.isPending}
              onChange={(val) => setFormState((prev) => ({ ...prev, sidebar_color: val }))}
            />
            <ColorField
              id="pref-topbar-color"
              label="Warna Latar Topbar"
              value={formState.topbar_color ?? DEFAULT_COLORS.topbar_color}
              disabled={!canEdit || updateMutation.isPending}
              onChange={(val) => setFormState((prev) => ({ ...prev, topbar_color: val }))}
            />
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pref-sidebar-opacity" className="text-xs font-medium text-slate-700">
                Opacity Sidebar ({Number(formState.sidebar_opacity ?? 1).toFixed(2)})
              </Label>
              <Input
                id="pref-sidebar-opacity"
                type="number"
                min={0}
                max={1}
                step={0.05}
                value={formState.sidebar_opacity ?? 1}
                onChange={(e) => {
                  const val = Math.min(1, Math.max(0, Number(e.target.value) || 0));
                  setFormState((prev) => ({ ...prev, sidebar_opacity: val }));
                }}
                disabled={!canEdit || updateMutation.isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pref-topbar-opacity" className="text-xs font-medium text-slate-700">
                Opacity Topbar ({Number(formState.topbar_opacity ?? 0.95).toFixed(2)})
              </Label>
              <Input
                id="pref-topbar-opacity"
                type="number"
                min={0}
                max={1}
                step={0.05}
                value={formState.topbar_opacity ?? 0.95}
                onChange={(e) => {
                  const val = Math.min(1, Math.max(0, Number(e.target.value) || 0));
                  setFormState((prev) => ({ ...prev, topbar_opacity: val }));
                }}
                disabled={!canEdit || updateMutation.isPending}
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Logo & Gambar Latar Landing"
          description="Unggah logo perusahaan dan latar belakang halaman landing"
        >
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-3">
              <Label className="text-xs font-medium text-slate-700">Logo Perusahaan</Label>
              {currentLogoUrl ? (
                <div className="flex h-20 w-20 items-center justify-center rounded-md border border-slate-200 bg-slate-50 p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={currentLogoUrl} alt="Logo saat ini" className="max-h-full max-w-full object-contain" />
                </div>
              ) : null}
              <FileInput
                accept="image/png,image/jpeg,image/webp"
                value={formState.logo ?? null}
                existingUrl={currentLogoUrl || undefined}
                onFileChange={(file) => setFormState((prev) => ({ ...prev, logo: file }))}
                helperText="Format PNG, JPG, atau WebP (maksimal 2 MB)"
                disabled={!canEdit || updateMutation.isPending}
              />
            </div>

            <div className="space-y-3">
              <Label className="text-xs font-medium text-slate-700">Gambar Latar Landing</Label>
              {currentBgUrl ? (
                <div className="flex h-20 w-40 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={currentBgUrl} alt="Latar saat ini" className="h-full w-full object-cover" />
                </div>
              ) : null}
              <FileInput
                accept="image/png,image/jpeg,image/webp"
                value={formState.landing_background ?? null}
                existingUrl={currentBgUrl || undefined}
                onFileChange={(file) => setFormState((prev) => ({ ...prev, landing_background: file }))}
                helperText="Format PNG, JPG, atau WebP (maksimal 4 MB)"
                disabled={!canEdit || updateMutation.isPending}
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Mode Pemeliharaan"
          description="Tampilkan pemberitahuan pemeliharaan pada halaman landing dan masuk"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-900">Aktifkan Mode Pemeliharaan</p>
                <p className="text-xs text-slate-500">
                  Menampilkan banner informasi pemeliharaan kepada pengguna sebelum masuk.
                </p>
              </div>
              <Switch
                checked={Boolean(formState.maintenance_mode)}
                onCheckedChange={(checked) =>
                  setFormState((prev) => ({ ...prev, maintenance_mode: checked }))
                }
                disabled={!canEdit || updateMutation.isPending}
              />
            </div>

            {formState.maintenance_mode ? (
              <div className="space-y-1.5">
                <Label htmlFor="pref-maintenance-msg" className="text-xs font-medium text-slate-700">
                  Pesan Pemeliharaan
                </Label>
                <Textarea
                  id="pref-maintenance-msg"
                  rows={2}
                  value={formState.maintenance_message ?? ''}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, maintenance_message: e.target.value }))
                  }
                  placeholder="Contoh: Sistem sedang dalam pemeliharaan terjadwal hingga pukul 22.00 WIB."
                  disabled={!canEdit || updateMutation.isPending}
                />
              </div>
            ) : null}
          </div>
        </SectionCard>

        {canEdit ? (
          <div className="flex justify-end">
            <Button type="submit" disabled={updateMutation.isPending} className="btn-primary!">
              <Save className="mr-2 h-4 w-4" />
              {updateMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </div>
        ) : null}
      </form>
    </div>
  );
}
