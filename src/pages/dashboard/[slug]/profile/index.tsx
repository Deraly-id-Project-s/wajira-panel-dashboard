import { useEffect, useState } from 'react';
import Head from 'next/head';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AtSign, Camera, Eye, EyeOff, KeyRound, Mail, Save, Shield, UserCircle } from 'lucide-react';
import { toast } from 'sonner';

import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { FileInput } from '@/components/ui/file-input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { LoadingState } from '@/components/ui/loading-state';
import { PageHeader } from '@/components/ui/page-header';
import { ParsedImage } from '@/components/ui/parsed-image';
import { PasswordRequirements } from '@/components/ui/password-requirements';
import RequiredMark from '@/components/ui/required-mark';
import { useAuthMe } from '@/features/auth/hooks/use-auth-me';
import { AuthService } from '@/features/auth/services/auth.service';
import { updateUserSchema } from '@/scheme/user.schema';
import { applyApiFormErrors } from '@/utils/apiErrorHandler';

const profileSchema = z.object({
  firstname: z.string().trim().min(1, 'Nama depan wajib diisi'),
  lastname: z.string().trim().optional(),
  username: z.string().trim().min(1, 'Username wajib diisi'),
  email: z.string().trim().email('Email tidak valid'),
  password: z.string().optional(),
  password_confirmation: z.string().optional(),
}).superRefine((data, ctx) => {
  if (!data.password && !data.password_confirmation) return;
  const parsed = updateUserSchema.safeParse({
    password: data.password || undefined,
    password_confirmation: data.password_confirmation || undefined,
  });
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: issue.message,
        path: issue.path,
      });
    }
  }
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export default function ProfilePage() {
  const { data: profileData, isLoading, refetch } = useAuthMe();
  const user = profileData?.data;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstname: '',
      lastname: '',
      username: '',
      email: '',
      password: '',
      password_confirmation: '',
    },
  });

  useEffect(() => {
    if (!user) return;
    form.reset({
      firstname: user.firstname || '',
      lastname: user.lastname || '',
      username: user.username || '',
      email: user.email || '',
      password: '',
      password_confirmation: '',
    });
    setAvatarFile(null);
    setAvatarPreview(null);
  }, [user, form]);

  useEffect(() => {
    return () => {
      if (avatarPreview?.startsWith('blob:')) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  const watchedFirstname = form.watch('firstname');
  const watchedLastname = form.watch('lastname');
  const displayName =
    [watchedFirstname, watchedLastname].filter(Boolean).join(' ').trim() ||
    user?.name ||
    'Pengguna';

  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'US';

  const roleName = user?.roles?.[0]?.name
    ? user.roles[0].name.charAt(0).toUpperCase() + user.roles[0].name.slice(1)
    : 'User';

  const handleAvatarChange = (file: File | null) => {
    if (file) {
      const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      const allowedExts = ['png', 'jpg', 'jpeg', 'webp'];
      if (!allowedTypes.includes(file.type) && !allowedExts.includes(ext)) {
        toast.error('Format gambar harus PNG, JPG, JPEG, atau WebP');
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        toast.error('Ukuran file gambar maksimal 2MB');
        return;
      }
    }

    if (avatarPreview?.startsWith('blob:')) {
      URL.revokeObjectURL(avatarPreview);
    }

    setAvatarFile(file);
    setAvatarPreview(file ? URL.createObjectURL(file) : null);
  };

  const handleSave = async (values: ProfileFormValues) => {
    if (!user?.id) return;

    setIsSubmitting(true);
    try {
      const firstname = values.firstname.trim();
      const lastname = (values.lastname ?? '').trim();
      const username = values.username.trim();
      const email = values.email.trim();
      const password = values.password?.trim() || undefined;
      const passwordConfirmation = values.password_confirmation?.trim() || undefined;

      await AuthService.updateProfile(user.id, {
        name: [firstname, lastname].filter(Boolean).join(' '),
        firstname,
        lastname,
        username,
        email,
        avatar: avatarFile,
        password,
        password_confirmation: passwordConfirmation,
      });
      toast.success('Profil berhasil diperbarui!');
      await refetch();
    } catch (error) {
      toast.error(
        applyApiFormErrors(error, form.setError, {
          knownFields: Object.keys(form.getValues()),
        }) || 'Gagal memperbarui profil',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <LoadingState variant="page" text="Memuat profil pengguna..." />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <Head>
        <title>Profil Saya - Wajira Dashboard</title>
      </Head>

      <div className="space-y-6">
        <PageHeader
          title="Profil Saya"
          subtitle={
            <div className="flex flex-wrap items-center gap-2">
              <span>Kelola identitas pengguna dan foto profil akun Anda.</span>
            </div>
          }
        />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSave)} className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Kolom Kiri: Foto Profil */}
            <div className="lg:col-span-4">
              <CollapsibleBox
                title="Foto Profil"
                description="Unggah foto terbaru untuk akun Anda."
                icon={Camera}
                defaultExpanded
              >
                <div className="space-y-5">
                  <div className="flex flex-col items-center gap-3 rounded-md border border-slate-100 bg-slate-50/70 p-5">
                    <div className="relative">
                      {avatarPreview || user?.avatar ? (
                        <ParsedImage
                          src={avatarPreview || user?.avatar}
                          alt="Foto profil"
                          className="h-28 w-28 rounded-full border-4 border-white bg-slate-100 object-cover shadow-md ring-1 ring-slate-200"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-white bg-orange-100 text-2xl font-bold text-orange-700 shadow-md ring-1 ring-slate-200">
                          {initials}
                        </div>
                      )}
                    </div>
                    <div className="max-w-full text-center">
                      <p className="truncate text-sm font-semibold text-slate-900">{displayName}</p>
                      <p className="truncate text-xs text-slate-500">{user?.email || '-'}</p>
                    </div>
                  </div>

                  <FileInput
                    id="avatar"
                    accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                    value={avatarFile}
                    onFileChange={handleAvatarChange}
                    disabled={isSubmitting}
                    helperText="PNG, JPG, JPEG, atau WebP maksimal 2 MB"
                  />
                </div>
              </CollapsibleBox>
            </div>

            {/* Kolom Kanan: Detail Pribadi & Informasi Akun */}
            <div className="space-y-6 lg:col-span-8">
              <CollapsibleBox
                title="Detail Pribadi"
                description="Perbarui nama dan username yang tampil di sistem."
                icon={UserCircle}
                defaultExpanded
              >
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="firstname"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          Nama Depan <RequiredMark />
                        </FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder="Masukkan nama depan"
                            disabled={isSubmitting}
                            className="h-11 bg-white"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="lastname"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nama Belakang</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            value={field.value ?? ''}
                            placeholder="Masukkan nama belakang"
                            disabled={isSubmitting}
                            className="h-11 bg-white"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="username"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          Username <RequiredMark />
                        </FormLabel>
                        <FormControl>
                          <div className="relative">
                            <AtSign className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                              {...field}
                              placeholder="Masukkan username"
                              disabled={isSubmitting}
                              className="h-11 bg-white pl-10"
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          Alamat Email <RequiredMark />
                        </FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                              {...field}
                              type="email"
                              placeholder="Masukkan alamat email"
                              disabled={isSubmitting}
                              className="h-11 bg-white pl-10"
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </CollapsibleBox>

              <CollapsibleBox
                title="Ubah Password"
                description="Kosongkan jika tidak ingin mengubah kata sandi akun."
                icon={KeyRound}
                defaultExpanded
              >
                <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password Baru (Opsional)</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input
                              {...field}
                              value={field.value ?? ''}
                              type={showPassword ? 'text' : 'password'}
                              placeholder="Masukkan password baru"
                              disabled={isSubmitting}
                              className="h-11 bg-white pr-10"
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                              onClick={() => setShowPassword((prev) => !prev)}
                              disabled={isSubmitting}
                            >
                              {showPassword ? (
                                <EyeOff className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <Eye className="h-4 w-4 text-muted-foreground" />
                              )}
                              <span className="sr-only">Toggle password visibility</span>
                            </Button>
                          </div>
                        </FormControl>
                        <PasswordRequirements password={field.value || ''} />
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="password_confirmation"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Konfirmasi Password Baru</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input
                              {...field}
                              value={field.value ?? ''}
                              type={showConfirmPassword ? 'text' : 'password'}
                              placeholder="Ulangi password baru"
                              disabled={isSubmitting}
                              className="h-11 bg-white pr-10"
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                              onClick={() => setShowConfirmPassword((prev) => !prev)}
                              disabled={isSubmitting}
                            >
                              {showConfirmPassword ? (
                                <EyeOff className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <Eye className="h-4 w-4 text-muted-foreground" />
                              )}
                              <span className="sr-only">Toggle password visibility</span>
                            </Button>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </CollapsibleBox>

              <CollapsibleBox
                title="Informasi Akun"
                description="Data akun dan hak akses yang dikelola oleh sistem."
                icon={Shield}
                defaultExpanded
              >
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <FormLabel className="flex items-center gap-1.5 text-slate-700">
                      <Shield className="h-3.5 w-3.5 text-slate-400" />
                      <span>Hak Akses / Role</span>
                    </FormLabel>
                    <div className="flex h-11 items-center rounded-md border border-slate-200 bg-slate-50 px-3">
                      <Badge variant="outline" className="border-slate-200 bg-white font-semibold text-slate-700">
                        {roleName}
                      </Badge>
                    </div>
                  </div>
                </div>
              </CollapsibleBox>

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  variant="default"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <LoadingState variant="inline" text="Menyimpan..." iconClassName="text-white" />
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      <span>Simpan Perubahan</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>
        </Form>
      </div>
    </DashboardLayout>
  );
}
