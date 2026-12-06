import { RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface TransactionUpdateRequestIndicatorProps {
  variant?: 'icon' | 'badge';
}

const TOOLTIP_MESSAGE = 'Terdapat pengajuan perubahan data ke Kas Harian yang sedang menunggu persetujuan.';

export function TransactionUpdateRequestIndicator({ variant = 'badge' }: TransactionUpdateRequestIndicatorProps) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          {variant === 'icon' ? (
            <span
              className="inline-flex shrink-0 cursor-help items-center text-amber-700"
              aria-label={TOOLTIP_MESSAGE}
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </span>
          ) : (
            <Badge
              variant="outline"
              className="inline-flex cursor-help items-center gap-1 rounded-full border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-800"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Menunggu Persetujuan Perubahan Data</span>
            </Badge>
          )}
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs text-xs">
          {TOOLTIP_MESSAGE}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
