'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createUserSchema, updateUserSchema, CreateUserFormValues, UpdateUserFormValues } from '@/scheme/user.schema';
import { FormDialog } from '@/components/ui/form-dialog';
import { Button } from '@/components/ui/button';
import { FileInput } from '@/components/ui/file-input';
import { Input } from '@/components/ui/input';
import { ParsedImage } from '@/components/ui/parsed-image';
import { PasswordRequirements } from '@/components/ui/password-requirements';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { User } from '@/@types/user.types';
import { useAssignRole, useCreateUser, useUpdateUser, useActivateUser, useDeactivateUser } from '@/hooks/useUser';
import { useRoles } from '@/hooks/useRole';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import { toast } from 'sonner';
import { Eye, EyeOff, Info } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import RequiredMark from '@/components/ui/required-mark';
import { useQuery } from '@tanstack/react-query';
import { fetchUserCompanies } from '@/services/company.service';
import { MultiSelect } from '@/components/ui/multi-select';
import { applyApiFormErrors } from '@/utils/apiErrorHandler';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
}

export function UserFormDialog({ open, onOpenChange, user }: Props) {
  const isEdit = Boolean(user);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();
  const assignRoleMutation = useAssignRole();
  const activateMutation = useActivateUser();
  const deactivateMutation = useDeactivateUser();
  const { data: roleOptions = [], isLoading: isRolesLoading } = useRoles();
  const { hasPermission } = usePermissionGuard();
  const canConfigureOtp = isEdit ? hasPermission('user:edit') : hasPermission('user:create');
  const { data: companyOptions = [], isLoading: isCompaniesLoading } = useQuery({
    queryKey: ['user-companies'],
    queryFn: () => fetchUserCompanies(),
  });

  // Using a union type for potential values
  const form = useForm<CreateUserFormValues | UpdateUserFormValues>({
    resolver: zodResolver(isEdit ? updateUserSchema : createUserSchema) as any,
    defaultValues: {
      name: '',
      email: '',
      username: '',
      firstname: '',
      lastname: '',
      roles: 'employee',
      password: '',
      password_confirmation: '',
      is_active: true,
      otp_code_required: false,
      company_ids: [],
    },
  });

  const watchedIsActive = Boolean(form.watch('is_active'));
  const isOtpSwitchAllowed = canConfigureOtp && watchedIsActive && (!isEdit || Boolean(user?.isActive));

  // Reset Form when Modal Opens/Closes or User Changes
  useEffect(() => {
    if (open) {
      if (user) {
        // Edit Mode: Prefill
        form.reset({
          name: user.name,
          email: user.email,
          username: user.username,
          firstname: user.firstname || '',
          lastname: user.lastname || '',
          roles: user.roles?.[0]?.name || roleOptions[0]?.name || '',
          password: '', // Password always empty on edit start
          password_confirmation: '',
          is_active: Boolean(user.isActive),
          otp_code_required: Boolean(user.otpCodeRequired ?? user.otp_code_required),
          company_ids: user.companies?.map((c) => Number(c.id)) || [],
        });
      } else {
        // Create Mode: Reset all
        form.reset({
          name: '',
          email: '',
          username: '',
          firstname: '',
          lastname: '',
          roles: roleOptions[0]?.name || 'employee',
          password: '',
          password_confirmation: '',
          is_active: true,
          otp_code_required: false,
          company_ids: [],
        });
      }
      setAvatarFile(null);
      setAvatarPreview((prev) => {
        if (prev?.startsWith('blob:')) URL.revokeObjectURL(prev);
        return null;
      });
    }
  }, [open, user, form, roleOptions]);

  useEffect(() => {
    return () => {
      if (avatarPreview?.startsWith('blob:')) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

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

  const onSubmit = async (values: any) => {
    if (createMutation.isPending || updateMutation.isPending || assignRoleMutation.isPending || activateMutation.isPending || deactivateMutation.isPending) return;

    // Hilangkan password kosong agar lolos validasi backend saat edit
    const payload = { ...values } as any;
    if (!payload.password) delete payload.password;
    if (!payload.password_confirmation) delete payload.password_confirmation;
    if (avatarFile) payload.avatar = avatarFile;

    // Gabungkan firstname dan lastname untuk kolom name yang wajib di backend
    payload.name = [payload.firstname, payload.lastname].filter(Boolean).join(' ');

    // Hapus is_active dari payload store/update biasa karena backend tidak menyimpannya via store/update
    if (!watchedIsActive) {
      payload.otp_code_required = false;
    }
    delete payload.is_active;

    try {
      if (isEdit && user) {
        await updateMutation.mutateAsync({
          id: user.id,
          ...payload,
        });

        // Update role via dedicated endpoint when changed
        const newRole = payload.roles;
        const currentRole = user.roles?.[0]?.name;
        if (newRole && newRole !== currentRole) {
          await assignRoleMutation.mutateAsync({ id: user.id, role: newRole });
        }

        // Handle activate/deactivate
        const isCurrentlyActive = Boolean(user.isActive);
        const shouldBeActive = Boolean(values.is_active);
        if (shouldBeActive !== isCurrentlyActive) {
          if (shouldBeActive) {
            await activateMutation.mutateAsync(user.id);
          } else {
            await deactivateMutation.mutateAsync(user.id);
          }
        }

        toast.success('Data berhasil diperbarui');
      } else {
        const createdUser = await createMutation.mutateAsync({
          ...payload,
        });

        // Jika dicentang aktif (is_active === true), jalankan aktivasi setelah user dibuat
        const shouldBeActive = Boolean(values.is_active);
        if (shouldBeActive) {
          await activateMutation.mutateAsync(createdUser.id);
        }

        toast.success('Data berhasil ditambahkan');
      }
      onOpenChange(false);
    } catch (error: any) {
      toast.error(
        applyApiFormErrors(error, form.setError, {
          knownFields: Object.keys(form.getValues()),
        }) || 'Terjadi kesalahan',
      );
    }
  };

  const isBusy = createMutation.isPending || updateMutation.isPending || assignRoleMutation.isPending || activateMutation.isPending || deactivateMutation.isPending || form.formState.isSubmitting;

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? 'Ubah Data Pengguna' : 'Tambah Data Pengguna'}
      onSubmit={(e: React.FormEvent) => { e.preventDefault(); void form.handleSubmit(onSubmit)(); }}
      maxWidthClassName="max-w-[700px]"
      isSubmitting={isBusy}
    >
      <Form {...form}>
        <div className="space-y-4">
          <FormItem>
            <FormLabel>Foto Profil (Avatar)</FormLabel>
            <div className="flex flex-col sm:flex-row items-center gap-4 rounded-md border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-orange-100 text-lg font-bold text-orange-700 shadow-sm ring-1 ring-slate-200">
                {avatarPreview || user?.avatar ? (
                  <ParsedImage
                    src={avatarPreview || user?.avatar}
                    alt="Preview Avatar"
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  (
                    [form.watch('firstname'), form.watch('lastname')]
                      .filter(Boolean)
                      .join(' ') ||
                    form.watch('username') ||
                    'US'
                  )
                    .split(' ')
                    .filter(Boolean)
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()
                )}
              </div>
              <div className="w-full">
                <FileInput
                  id="user-avatar"
                  accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                  value={avatarFile}
                  onFileChange={handleAvatarChange}
                  disabled={isBusy}
                  helperText="Format PNG, JPG, JPEG, atau WebP maksimal 2 MB"
                />
              </div>
            </div>
          </FormItem>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email<RequiredMark /></FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="user@mail.com" {...field} disabled={isBusy} />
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
                  <FormLabel>Username<RequiredMark /></FormLabel>
                  <FormControl>
                    <Input placeholder="username" {...field} disabled={isBusy} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="firstname"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nama Depan<RequiredMark /></FormLabel>
                  <FormControl>
                    <Input placeholder="Nama depan" {...field} disabled={isBusy} />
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
                    <Input placeholder="Nama belakang" {...field} disabled={isBusy} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password {isEdit && '(Opsional)'}{!isEdit && <RequiredMark />}</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input type={showPassword ? 'text' : 'password'} placeholder={isEdit ? 'Kosongkan jika tidak diubah' : 'Masukkan password'} {...field} disabled={isBusy} />
                    <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent" onClick={() => setShowPassword(!showPassword)} disabled={isBusy}>
                      {showPassword ? <EyeOff className="h-4 w-4 text-muted-foreground" /> : <Eye className="h-4 w-4 text-muted-foreground" />}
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
                <FormLabel>Konfirmasi Password{!isEdit && <RequiredMark />}</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input type={showConfirmPassword ? 'text' : 'password'} placeholder="Ulangi password" {...field} disabled={isBusy} />
                    <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent" onClick={() => setShowConfirmPassword(!showConfirmPassword)} disabled={isBusy}>
                      {showConfirmPassword ? <EyeOff className="h-4 w-4 text-muted-foreground" /> : <Eye className="h-4 w-4 text-muted-foreground" />}
                      <span className="sr-only">Toggle password visibility</span>
                    </Button>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="roles"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Hak Akses<RequiredMark /></FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value} disabled={isBusy || isRolesLoading}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={isRolesLoading ? 'Memuat role...' : 'Pilih role'} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {roleOptions.map((role) => (
                      <SelectItem key={role.id} value={role.name}>
                        {role.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="company_ids"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Perusahaan</FormLabel>
                <FormControl>
                  <MultiSelect
                    options={companyOptions.map((company) => ({
                      label: company.name,
                      value: Number(company.id),
                    }))}
                    value={field.value || []}
                    onChange={field.onChange}
                    placeholder={isCompaniesLoading ? 'Memuat perusahaan...' : 'Pilih perusahaan'}
                    disabled={isBusy || isCompaniesLoading}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="is_active"
            render={({ field }) => (
              <FormItem className="space-y-2">
                <FormLabel>Jadikan Aktif<RequiredMark /></FormLabel>
                <FormControl>
                  <div className="flex items-center space-x-3 h-9">
                    <Switch
                      checked={Boolean(field.value)}
                      onCheckedChange={(checked) => {
                        field.onChange(checked);
                        if (!checked) {
                          form.setValue('otp_code_required', false, { shouldDirty: true });
                        }
                      }}
                      disabled={isBusy}
                    />
                    <span className={`text-sm font-medium ${Boolean(field.value) ? 'text-green-600' : 'text-slate-400'}`}>
                      {Boolean(field.value) ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="rounded-md border border-blue-100 bg-blue-50/55 p-3 text-[12px] text-blue-800 flex items-start gap-2 leading-relaxed">
            <Info className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
            <span>
              Pengaturan ini digunakan untuk memberi atau mencabut akses aktif pengguna agar dapat masuk (login) ke dalam sistem dashboard.
            </span>
          </div>

          <FormField
            control={form.control}
            name="otp_code_required"
            render={({ field }) => (
              <FormItem className="space-y-2 rounded-md border border-slate-200 bg-slate-50/50 p-3.5">
                <div className="flex items-center gap-1.5">
                  <FormLabel>Diperlukan OTP akses direksi</FormLabel>
                  <TooltipProvider delayDuration={150}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          aria-label="Informasi OTP akses direksi"
                          className="inline-flex items-center text-slate-400 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--company-primary,#94a3b8)] rounded-full cursor-help"
                        >
                          <Info className="h-3.5 w-3.5" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent
                        side="top"
                        align="start"
                        className="max-w-xs rounded-md border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-700 shadow-md"
                      >
                        {isOtpSwitchAllowed
                          ? 'Pengaturan ini digunakan untuk keperluan akses OTP bagi direksi, baik melalui WhatsApp (WA) maupun email saat mengakses fitur atau persetujuan tertentu.'
                          : 'Pengguna harus berstatus aktif terlebih dahulu sebelum akses OTP direksi dapat diaktifkan.'}
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                <FormControl>
                  <div className="flex items-center space-x-3 h-9">
                    <Switch
                      checked={Boolean(field.value)}
                      onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                      disabled={isBusy || !isOtpSwitchAllowed}
                    />
                    <span className={`text-sm font-medium ${Boolean(field.value) ? 'text-green-600' : 'text-slate-400'}`}>
                      {Boolean(field.value) ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </Form>
    </FormDialog>
  );
}
