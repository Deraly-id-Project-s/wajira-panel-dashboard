import * as React from 'react';
import { AlertCircle, Inbox, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  title: string;
  description?: string;
  variant?: 'empty' | 'error';
  icon?: React.ComponentType<{ className?: string }>;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  title,
  description,
  variant = 'empty',
  icon,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  const isError = variant === 'error';
  const Icon = icon ?? (isError ? AlertCircle : Inbox);

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-md border px-6 py-10 text-center transition-colors duration-200',
        isError
          ? 'border-rose-200 bg-rose-50/50 text-rose-900'
          : 'border-dashed border-slate-200 bg-slate-50/60 text-slate-700',
        className,
      )}
    >
      <div
        className={cn(
          'mb-3 flex h-11 w-11 items-center justify-center rounded-full border',
          isError
            ? 'border-rose-200 bg-white text-rose-600'
            : 'border-slate-200 bg-white text-slate-500',
        )}
      >
        <Icon className="h-5 w-5" />
      </div>

      <p className="text-sm font-semibold text-slate-900">{title}</p>
      {description ? (
        <p className="mt-1 max-w-md text-xs text-slate-500 sm:text-sm">{description}</p>
      ) : null}

      {actionLabel && onAction ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onAction}
          className="mt-4 rounded-md border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RotateCw className="mr-1.5 h-3.5 w-3.5" />
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
