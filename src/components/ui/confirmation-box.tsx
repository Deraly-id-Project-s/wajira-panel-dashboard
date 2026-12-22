import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button, type buttonVariants } from '@/components/ui/button';
import type { VariantProps } from 'class-variance-authority';
import { InformationCard, type InformationCardVariant } from '@/components/ui/information-card';

export interface ConfirmationBoxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  infoTitle?: React.ReactNode;
  infoMessage?: React.ReactNode;
  infoVariant?: InformationCardVariant;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: VariantProps<typeof buttonVariants>['variant'];
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
  children?: React.ReactNode;
}

/**
 * Reusable confirmation modal with optional contextual InformationCard.
 */
export function ConfirmationBox({
  open,
  onOpenChange,
  title,
  description,
  infoTitle,
  infoMessage,
  infoVariant = 'info',
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  confirmVariant = 'default',
  isLoading = false,
  onConfirm,
  children,
}: ConfirmationBoxProps) {
  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !isLoading && onOpenChange(nextOpen)}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader className="space-y-3">
          <DialogTitle>{title}</DialogTitle>
          {description ? (
            <DialogDescription className="text-sm text-slate-600 leading-relaxed">
              {description}
            </DialogDescription>
          ) : null}
          {infoMessage ? (
            <InformationCard
              variant={infoVariant}
              title={infoTitle}
              description={infoMessage}
            />
          ) : null}
          {children}
        </DialogHeader>
        <DialogFooter className="mt-4 flex justify-end gap-2">
          <Button
            size="sm"
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            {cancelLabel}
          </Button>
          <Button
            size="sm"
            type="button"
            variant={confirmVariant}
            onClick={onConfirm}
            disabled={isLoading}
            loading={isLoading}
          >
            {isLoading ? 'Memproses...' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
