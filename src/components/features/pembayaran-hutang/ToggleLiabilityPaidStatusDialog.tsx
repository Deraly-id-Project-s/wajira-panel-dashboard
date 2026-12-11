import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { LoadingState } from '@/components/ui/loading-state';

interface ToggleLiabilityPaidStatusDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetIsPaid: boolean;
  code?: string;
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ToggleLiabilityPaidStatusDialog({
  open,
  onOpenChange,
  targetIsPaid,
  code,
  isLoading = false,
  onConfirm,
}: ToggleLiabilityPaidStatusDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {targetIsPaid ? 'Tandai Transaksi Lunas?' : 'Batalkan Status Lunas?'}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {targetIsPaid
              ? `Apakah Anda yakin ingin menandai transaksi ${code || ''} sebagai lunas? Sistem akan menyesuaikan saldo kas terkait secara otomatis.`
              : `Apakah Anda yakin ingin membatalkan status lunas untuk transaksi ${code || ''}? Saldo kas terkait akan disesuaikan kembali.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Batal</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              void onConfirm();
            }}
            disabled={isLoading}
            className={targetIsPaid ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-amber-600 text-white hover:bg-amber-700'}
          >
            {isLoading ? (
              <LoadingState variant="inline" text="Memproses..." iconClassName="text-white" />
            ) : targetIsPaid ? (
              'Ya, Tandai Lunas'
            ) : (
              'Ya, Batal Lunas'
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
