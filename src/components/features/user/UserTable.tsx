import { useCallback, useMemo, useState } from 'react';
import { User } from '@/@types/user.types';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MoreVertical, Plus, Info, Download } from 'lucide-react';
import { useTableSort } from '@/hooks/useTableSort';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Switch } from '@/components/ui/switch';
import { useActivateUser, useDeactivateUser, useExportUsers, useUpdateUser } from '@/hooks/useUser';
import { getUserPassword } from '@/services/user.service';
import { getApiErrorMessage } from '@/utils/apiErrorHandler';
import { toast } from 'sonner';
import { CopyBox } from '@/components/ui/copy-box';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { SearchPagination } from '@/components/ui/search-pagination';
import { FormatDate } from '@/components/ui/format-date';
import { LoadingState } from '@/components/ui/loading-state';
import { ParsedImage } from '@/components/ui/parsed-image';
import { ReferenceLink } from '@/components/ui/reference-link';
import { useRouter } from 'next/router';

const getUserInitials = (user: User): string => {
  const displayName = user.name || [user.firstname, user.lastname].filter(Boolean).join(' ') || user.username || '';
  return (
    displayName
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'US'
  );
};

interface Props {
  data: User[];
  onEdit: (user: User) => void;
  onDelete: (user: User) => void;
  onAdd?: () => void;
  isLoading?: boolean;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
}

export function UserTable({ data, onEdit, onDelete, onAdd, isLoading, canCreate, canEdit, canDelete, canExport }: Props) {
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  const router = useRouter();
  const { slug } = router.query;

  const activateMutation = useActivateUser();
  const deactivateMutation = useDeactivateUser();
  const updateUserMutation = useUpdateUser();
  const exportMutation = useExportUsers();

  const [search, setSearch] = useState('');

  const filteredData = useMemo(() => {
    if (!search) return data;
    const lower = search.toLowerCase();
    return data.filter((user) => {
      const matchUsername = user.username?.toLowerCase().includes(lower);
      const matchName = user.name?.toLowerCase().includes(lower);
      const matchRoles = user.roles?.some((r) => r.name.toLowerCase().includes(lower));
      const matchCompanies = user.company_list?.toLowerCase().includes(lower);
      return matchUsername || matchName || matchRoles || matchCompanies;
    });
  }, [data, search]);

  const { sortedData, sortKey, sortOrder, handleSort } = useTableSort({
    data: filteredData,
  });

  const totalPages = Math.max(1, Math.ceil(sortedData.length / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentData = useMemo(() => sortedData.slice(startIndex, endIndex), [sortedData, startIndex, endIndex]);

  const handleItemsPerPageChange = (value: number) => {
    setItemsPerPage(value);
    setCurrentPage(1);
  };

  const handleToggleStatus = useCallback(async (user: User, checked: boolean) => {
    try {
      if (checked) {
        await activateMutation.mutateAsync(user.id);
        toast.success(`User ${user.name} berhasil diaktifkan`);
      } else {
        await deactivateMutation.mutateAsync(user.id);
        toast.success(`User ${user.name} berhasil dinonaktifkan`);
      }
    } catch (error: any) {
      toast.error(error.message || 'Gagal mengubah status user');
    }
  }, [activateMutation, deactivateMutation]);

  const handleToggleOtp = useCallback(async (user: User, checked: boolean) => {
    const isUserActive = user.isActive === true || user.isActive === 1;
    if (checked && !isUserActive) {
      toast.warning('Akses OTP hanya dapat diaktifkan untuk pengguna yang berstatus aktif.');
      return;
    }

    try {
      await updateUserMutation.mutateAsync({
        id: user.id,
        otp_code_required: checked,
      });
      toast.success(`OTP akses direksi untuk ${user.name} ${checked ? 'diaktifkan' : 'dinonaktifkan'}`);
    } catch (error: any) {
      toast.error(getApiErrorMessage(error) || 'Gagal mengubah pengaturan OTP direksi');
    }
  }, [updateUserMutation]);

  const [fetchingPasswordId, setFetchingPasswordId] = useState<number | string | null>(null);

  const handleCopyPassword = useCallback(async (userId: number | string) => {
    setFetchingPasswordId(userId);
    try {
      const password = await getUserPassword(userId);
      await navigator.clipboard.writeText(password);
      toast.success('Password berhasil disalin ke clipboard');
    } catch (error: any) {
      toast.error(error?.message || 'Gagal menyalin password');
    } finally {
      setFetchingPasswordId(null);
    }
  }, []);

  const handleSearchChange = (val: string) => {
    setSearch(val);
    setCurrentPage(1);
  };

  const columns = useMemo<ColumnDef<User>[]>(
    () => [
      {
        header: 'Gambar Profile',
        alignment: 'center',
        cell: (item) => (
          <div className="mx-auto flex h-9 w-9 items-center justify-center overflow-hidden rounded-full text-[13px] font-bold text-white btn-primary">
            {item.avatar ? (
              <ParsedImage
                src={item.avatar}
                alt={item.name || item.username || 'Avatar'}
                className="h-full w-full object-cover"
              />
            ) : (
              getUserInitials(item)
            )}
          </div>
        ),
      },
      {
        header: 'Username',
        accessorKey: 'username',
        sortable: true,
        alignment: 'left',
        cell: (item) => <CopyBox text={item.username || '-'} />,
      },
      {
        header: 'Email',
        accessorKey: 'email',
        sortable: true,
        alignment: 'left',
        cell: (item) => <CopyBox text={item.email || '-'} />,
      },
      {
        header: 'Nama Pengguna',
        accessorKey: 'name',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-slate-900">{item.name}</span>
            {Boolean(item.otpCodeRequired ?? item.otp_code_required) ? (
              <Badge
                variant="outline"
                className="rounded-full border-blue-200 bg-blue-50 px-2 py-0 text-[10px] font-medium text-blue-700"
              >
                OTP Direksi
              </Badge>
            ) : null}
          </div>
        ),
      },
      {
        header: 'Perusahaan',
        accessorKey: 'company_list',
        alignment: 'left',
        className: 'w-[25%]',
        cell: (item) => {
          const list = item.company_list
            ? item.company_list.split(',').map((name) => name.trim()).filter(Boolean)
            : (item.companies?.map((c) => c.name).filter(Boolean) ?? []);
          if (list.length === 0) {
            return (
              <Badge variant="outline" className="bg-slate-50 border-slate-200 text-slate-500 font-normal py-0.5 px-2 text-[11px] rounded-md">
                Belum ada perusahaan
              </Badge>
            );
          }
          return (
            <div className="flex flex-wrap gap-1.5 items-center">
              {list.map((name) => (
                <Badge key={name} variant="outline" className="bg-slate-50 border-slate-200 text-slate-700 font-normal py-0.5 px-2 text-[11px] rounded-md">
                  {name}
                </Badge>
              ))}
            </div>
          );
        },
      },
      {
        header: 'Terakhir Login',
        accessorKey: 'last_login',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <FormatDate
            value={item.last_login}
            includeTime
            className="whitespace-nowrap text-xs text-slate-700"
          />
        ),
      },
      {
        header: 'Hak Akses',
        alignment: 'left',
        cell: (item) => item.roles && item.roles.length > 0 ? (
          <ReferenceLink href={`/dashboard/${slug}/settings/roles?search=${item.roles?.map((r) => r.name).join(',')}`}>
            {item.roles?.map((r) => r.name).join(', ')}
          </ReferenceLink>
        ) : (
          <Badge variant="outline" className="bg-slate-50 border-slate-200 text-slate-700 font-normal py-0.5 px-2 text-[11px] rounded-md">Belum ditambahkan</Badge>
        ),
      },
      {
        header: 'OTP Direksi',
        tooltip: 'Pengaturan ini digunakan untuk keperluan akses OTP bagi direksi, baik melalui WhatsApp (WA) maupun email saat mengakses fitur atau persetujuan tertentu.',
        alignment: 'left',
        cell: (item) => {
          const isUserActive = item.isActive === true || item.isActive === 1;
          const isOtpRequired = Boolean(item.otpCodeRequired ?? item.otp_code_required);
          const isUpdating = updateUserMutation.isPending && updateUserMutation.variables?.id === item.id;

          if (isUpdating) {
            return (
              <div className="flex items-center justify-center gap-2">
                <LoadingState variant="inline" text={null} />
                <span className="text-xs font-medium text-slate-400 italic">Memproses...</span>
              </div>
            );
          }

          return (
            <div className="flex items-center justify-center gap-2">
              {!isUserActive && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label="Informasi OTP akses direksi"
                        className="cursor-help text-orange-500 hover:text-orange-700 transition-colors flex items-center shrink-0"
                      >
                        <Info className="h-3.5 w-3.5 mr-0.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent
                      side="top"
                      align="center"
                      className="max-w-xs rounded-md border border-slate-200 bg-white p-2 text-xs text-slate-700 shadow-md"
                    >
                      Pengguna harus berstatus aktif terlebih dahulu sebelum akses OTP direksi dapat diaktifkan.
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
              <Switch
                checked={isOtpRequired}
                onCheckedChange={(checked) => handleToggleOtp(item, checked)}
                disabled={!isUserActive || updateUserMutation.isPending || !canEdit}
              />
              <span className={`text-xs font-medium ${isOtpRequired ? 'text-green-600' : 'text-slate-400'}`}>
                {isOtpRequired ? 'Aktif' : 'Nonaktif'}
              </span>
            </div>
          );
        },
      },
      {
        header: 'Status',
        tooltip: 'Menonaktifkan pengguna akan menonaktifkan akses akun sehingga pengguna yang berstatus nonaktif tidak dapat melakukan login ke dashboard.',
        alignment: 'left',
        cell: (item) => {
          const isActive = item.isActive === true || item.isActive === 1;
          const isActivating = activateMutation.isPending && activateMutation.variables === item.id;
          const isDeactivating = deactivateMutation.isPending && deactivateMutation.variables === item.id;
          const isUpdating = isActivating || isDeactivating;
          const isAdmin = Boolean(item?.roles?.some((r) => r.name.toLowerCase() === 'admin'));

          if (isUpdating) {
            return (
              <div className="flex items-center justify-center gap-2">
                <LoadingState variant="inline" text={null} />
                <span className="text-xs font-medium text-slate-400 italic">Memproses...</span>
              </div>
            );
          }

          return (
            <div className="flex items-center justify-center gap-2">
              {!isActive && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button type="button" className="cursor-help text-orange-500 hover:text-orange-700 transition-colors flex items-center shrink-0">
                        <Info className="h-3.5 w-3.5 mr-0.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" align="center" className="max-w-xs bg-slate-900 text-white rounded-md p-2 text-xs shadow-md">
                      Akun ini non-aktif, pengguna tidak bisa menggunakan akun ini untuk login ke Dashboard
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
              <Switch
                checked={isActive}
                onCheckedChange={(checked) => handleToggleStatus(item, checked)}
                disabled={activateMutation.isPending || deactivateMutation.isPending || !canEdit || isAdmin}
              />
              <span className={`text-xs font-medium ${isActive ? 'text-green-600' : 'text-slate-400'}`}>
                {isActive ? 'Aktif' : 'Nonaktif'}
              </span>
            </div>
          );
        },
      },
      {
        header: 'Aksi',
        alignment: 'left',
        sticky: 'right',
        className: 'w-[80px]',
        cell: (item) => {
          const isAdmin = Boolean(item?.roles?.some((r) => r.name?.toLowerCase() === 'admin'));
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="ghost" className="h-8 w-8 p-0 rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900 mx-auto">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[150px] rounded-md border-slate-200 p-1.5 shadow-lg">
                <DropdownMenuItem onClick={() => onEdit(item)} disabled={!canEdit} className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer">
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => handleCopyPassword(item.id)}
                  disabled={!canEdit || fetchingPasswordId !== null}
                  className="rounded-md px-3 py-2 text-sm cursor-pointer disabled:pointer-events-none disabled:opacity-50"
                >
                  {fetchingPasswordId === item.id ? 'Menyalin...' : 'Salin Password'}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    if (isAdmin) return;
                    onDelete(item);
                  }}
                  disabled={!canDelete || isAdmin}
                  className="rounded-md px-3 py-2 text-sm text-red-600 focus:bg-red-50 focus:text-red-600 cursor-pointer disabled:pointer-events-none disabled:opacity-50"
                >
                  Hapus
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [onEdit, onDelete, activateMutation.isPending, deactivateMutation.isPending, activateMutation.variables, deactivateMutation.variables, updateUserMutation.isPending, updateUserMutation.variables, handleToggleStatus, handleToggleOtp, fetchingPasswordId, handleCopyPassword, canEdit, canDelete, slug]
  );

  const headerActions = useMemo(
    () => (
      <div className="flex flex-wrap items-center gap-2">
        {canExport && (
          <Button
            type="button"
            variant="outline"
            onClick={() => exportMutation.mutate({ search: search || undefined })}
            disabled={exportMutation.isPending}
          >
            <Download className="h-4 w-4 mr-2" />
            {exportMutation.isPending ? 'Mengekspor...' : 'Export Excel'}
          </Button>
        )}
        {onAdd && (
          <Button onClick={canCreate ? onAdd : () => { }} disabled={!canCreate} className="btn-primary!">
            <Plus className="h-4 w-4 mr-2" />
            Tambah Data
          </Button>
        )}
      </div>
    ),
    [onAdd, canCreate, canExport, exportMutation, search]
  );

  return (
    <SearchPagination
      searchValue={search}
      onSearchChange={handleSearchChange}
      page={currentPage}
      perPage={itemsPerPage}
      total={filteredData.length}
      lastPage={totalPages}
      onPageChange={setCurrentPage}
      onPerPageChange={handleItemsPerPageChange}
      actions={headerActions}
    >
      <BaseTable
        data={currentData}
        columns={columns}
        loading={isLoading}
        sortBy={sortKey || undefined}
        sortDirection={sortOrder || undefined}
        onSortChange={(key) => handleSort(key as any)}
      />
    </SearchPagination>
  );
}
