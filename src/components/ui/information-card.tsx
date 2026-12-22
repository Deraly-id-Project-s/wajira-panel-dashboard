import * as React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export type InformationCardVariant = 'info' | 'warning' | 'success' | 'neutral';

export interface InformationCardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  variant?: InformationCardVariant;
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
}

const variantClasses: Record<InformationCardVariant, string> = {
  info: 'border-blue-200 bg-blue-50/80 text-blue-900',
  warning: 'border-amber-200 bg-amber-50/80 text-amber-950',
  success: 'border-emerald-200 bg-emerald-50/80 text-emerald-900',
  neutral: 'border-slate-200 bg-slate-50 text-slate-700',
};

const iconClasses: Record<InformationCardVariant, string> = {
  info: 'text-blue-600',
  warning: 'text-amber-600',
  success: 'text-emerald-600',
  neutral: 'text-slate-600',
};

const DefaultIcon = ({ variant }: { variant: InformationCardVariant }) => {
  const className = cn('h-4 w-4 shrink-0 mt-0.5', iconClasses[variant]);
  if (variant === 'warning') return <AlertTriangle className={className} />;
  if (variant === 'success') return <CheckCircle2 className={className} />;
  return <Info className={className} />;
};

/**
 * Reusable information card for displaying contextual notices, warnings, or action impacts.
 */
export function InformationCard({
  variant = 'info',
  title,
  description,
  icon,
  children,
  className,
  ...props
}: InformationCardProps) {
  return (
    <div
      role="status"
      className={cn(
        'w-full rounded-md border p-3 text-sm',
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      <div className="flex items-start gap-2.5">
        {icon ? <span className="shrink-0 mt-0.5">{icon}</span> : <DefaultIcon variant={variant} />}
        <div className="space-y-1 text-left leading-relaxed">
          {title ? <p className="font-semibold leading-snug">{title}</p> : null}
          {description ? <div className="text-xs sm:text-sm opacity-95">{description}</div> : null}
          {children}
        </div>
      </div>
    </div>
  );
}
