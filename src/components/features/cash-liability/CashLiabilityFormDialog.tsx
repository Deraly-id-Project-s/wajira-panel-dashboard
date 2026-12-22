import { useEffect } from 'react';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { CashLiabilityCategory, CashLiabilityItem, CashLiabilityTransactionType } from '@/@types/cash-liability.types';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { InputDate } from '@/components/ui/input-date';
import { Label } from '@/components/ui/label';
import { MoneyInput } from '@/components/ui/money-input';
import RequiredMark from '@/components/ui/required-mark';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useCreateCashLiability, useUpdateCashLiability } from '@/hooks/useCashLiability';
import { applyApiFormErrors } from '@/utils/apiErrorHandler';
import { LIABILITY_CATEGORY_OPTIONS } from './liability-category.utils';

const cashLiabilityFormSchema = z.object({
  code: z.string().optional(),
  liability_category: z.enum(['general', 'director', 'transaction', 'bank', 'lasing', 'employee']),
  date: z.string().min(1, 'Tanggal wajib diisi'),
  due_date: z.string().optional(),
  amount: z.number().min(1, 'Nominal harus lebih dari 0'),
  description: z.string().optional(),
});

type CashLiabilityFormValues = z.infer<typeof cashLiabilityFormSchema>;

interface CashLiabilityFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transactionType: CashLiabilityTransactionType;
  companyId?: number;
  editingItem?: CashLiabilityItem | null;
}

const toDateInputValue = (value?: string | null) => {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
};

export function CashLiabilityFormDialog({
  open,
  onOpenChange,
  transactionType,
  companyId,
  editingItem,
}: CashLiabilityFormDialogProps) {
  const isEdit = Boolean(editingItem);
  const entityLabel = transactionType === 'payable' ? 'Hutang' : 'Piutang';

  const createMutation = useCreateCashLiability();
  const updateMutation = useUpdateCashLiability();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const form = useForm<CashLiabilityFormValues>({
    resolver: zodResolver(cashLiabilityFormSchema),
    defaultValues: {
      code: '',
      liability_category: 'general',
      date: new Date().toISOString().slice(0, 10),
      due_date: '',
      amount: 0,
      description: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      form.reset({
        code: editingItem.code && editingItem.code !== '-' ? editingItem.code : '',
        liability_category: (editingItem.liability_category || 'general') as CashLiabilityCategory,
        date: toDateInputValue(editingItem.date || editingItem.cash_flow?.date) || new Date().toISOString().slice(0, 10),
        due_date: toDateInputValue(editingItem.due_date),
        amount: Number(editingItem.amount || editingItem.principal_amount || 0),
        description: editingItem.description ?? editingItem.cash_flow?.note ?? '',
      });
    } else {
      form.reset({
        code: '',
        liability_category: 'general',
        date: new Date().toISOString().slice(0, 10),
        due_date: '',
        amount: 0,
        description: '',
      });
    }
  }, [editingItem, form, open]);

  const handleSubmit = async (values: CashLiabilityFormValues) => {
    const payload = {
      ...(values.code?.trim() ? { code: values.code.trim() } : {}),
      liability_category: values.liability_category || 'general',
      date: values.date,
      due_date: values.due_date?.trim() ? values.due_date : null,
      amount: Number(values.amount),
      description: values.description?.trim() ? values.description.trim() : null,
    };

    try {
      if (isEdit && editingItem) {
        await updateMutation.mutateAsync({
          id: editingItem.id,
          payload: {
            company_id: companyId || undefined,
            ...payload,
          },
        });
        toast.success(`Data ${entityLabel.toLowerCase()} berhasil diperbarui`);
      } else {
        await createMutation.mutateAsync({
          company_id: companyId || undefined,
          liability_type: transactionType,
          ...payload,
        });
        toast.success(`Data ${entityLabel.toLowerCase()} berhasil ditambahkan`);
      }
      onOpenChange(false);
    } catch (error) {
      toast.error(
        applyApiFormErrors(error, form.setError, {
          knownFields: Object.keys(form.getValues()),
        }) || `Gagal menyimpan data ${entityLabel.toLowerCase()}`,
      );
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? `Edit Data ${entityLabel}` : `Tambah Data ${entityLabel}`}
      description={
        isEdit
          ? `Perbarui informasi data ${entityLabel.toLowerCase()} manual.`
          : `Buat catatan data ${entityLabel.toLowerCase()} manual baru.`
      }
      onSubmit={form.handleSubmit(handleSubmit)}
      submitLabel={isEdit ? 'Simpan Perubahan' : 'Simpan'}
      isSubmitting={isSubmitting}
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="liability-code">Kode (opsional)</Label>
            <Input
              id="liability-code"
              disabled={isSubmitting}
              value={form.watch('code') || ''}
              onChange={(e) => form.setValue('code', e.target.value, { shouldValidate: true })}
              placeholder="Kosongkan untuk generate kode otomatis"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="liability-category">Kategori {entityLabel}</Label>
            <Select
              value={form.watch('liability_category') || 'general'}
              onValueChange={(val) => form.setValue('liability_category', val as CashLiabilityCategory, { shouldValidate: true })}
              disabled={isSubmitting}
            >
              <SelectTrigger id="liability-category" className="w-full bg-white">
                <SelectValue placeholder="Pilih kategori" />
              </SelectTrigger>
              <SelectContent>
                {LIABILITY_CATEGORY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="liability-date">
              Tanggal <RequiredMark />
            </Label>
            <InputDate
              id="liability-date"
              required
              disabled={isSubmitting}
              value={form.watch('date')}
              onChange={(e) => form.setValue('date', e.target.value, { shouldValidate: true })}
            />
            {form.formState.errors.date && (
              <p className="text-xs text-red-500">{form.formState.errors.date.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="liability-due-date">Tanggal Jatuh Tempo</Label>
            <InputDate
              id="liability-due-date"
              disabled={isSubmitting}
              value={form.watch('due_date') || ''}
              onChange={(e) => form.setValue('due_date', e.target.value, { shouldValidate: true })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="liability-amount">
            Nominal (IDR) <RequiredMark />
          </Label>
          <MoneyInput
            id="liability-amount"
            required
            currency="IDR"
            disabled={isSubmitting}
            value={form.watch('amount')}
            onChangeValue={(val) => form.setValue('amount', val, { shouldValidate: true })}
            placeholder="0"
          />
          {form.formState.errors.amount && (
            <p className="text-xs text-red-500">{form.formState.errors.amount.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="liability-description">Keterangan</Label>
          <Textarea
            id="liability-description"
            disabled={isSubmitting}
            value={form.watch('description') || ''}
            onChange={(e) => form.setValue('description', e.target.value, { shouldValidate: true })}
            placeholder={`Masukkan keterangan ${entityLabel.toLowerCase()}...`}
            rows={3}
          />
        </div>
      </div>
    </FormDialog>
  );
}
