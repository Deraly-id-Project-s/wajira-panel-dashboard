import * as React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export interface SkeletonBlockProps {
  variant?: 'card' | 'stats-grid' | 'section';
  count?: number;
  className?: string;
}

export function SkeletonBlock({
  variant = 'card',
  count = 4,
  className,
}: SkeletonBlockProps) {
  if (variant === 'stats-grid') {
    return (
      <div className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4', className)}>
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-md border border-slate-200 bg-white p-5 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-10 w-10 rounded-md" />
              <Skeleton className="h-4 w-16 rounded-full" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-3.5 w-32" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'section') {
    return (
      <div className={cn('rounded-md border border-slate-200 bg-white p-6 shadow-xs space-y-4', className)}>
        <div className="space-y-2">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-3.5 w-64" />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Array.from({ length: count }).map((_, idx) => (
            <Skeleton key={idx} className="h-20 w-full rounded-md" />
          ))}
        </div>
      </div>
    );
  }

  return <Skeleton className={cn('h-40 w-full rounded-md', className)} />;
}
