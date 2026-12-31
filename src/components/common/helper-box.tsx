import * as React from 'react';
import { AlertTriangle, CheckCircle2, Info, PencilLine } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export interface HelperStatusItem {
  key: string;
  label: string;
  description: string;
  note?: string;
  isException?: boolean;
  isEditable?: boolean;
}

export interface HelperBoxProps {
  title: string;
  description?: string;
  statuses: HelperStatusItem[];
  triggerLabel?: string;
  children?: React.ReactNode;
}

export function HelperBox({
  title,
  description,
  statuses,
  triggerLabel = 'Lihat informasi status',
  children,
}: HelperBoxProps) {
  const [open, setOpen] = React.useState(false);
  const [activeKey, setActiveKey] = React.useState<string>(statuses[0]?.key ?? '');

  React.useEffect(() => {
    if (open && statuses.length > 0 && !statuses.some((item) => item.key === activeKey)) {
      setActiveKey(statuses[0].key);
    }
  }, [open, statuses, activeKey]);

  const linearStatuses = React.useMemo(
    () => statuses.filter((item) => !item.isException),
    [statuses],
  );
  const exceptionStatuses = React.useMemo(
    () => statuses.filter((item) => item.isException),
    [statuses],
  );
  const activeStatus = statuses.find((item) => item.key === activeKey) ?? statuses[0];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={triggerLabel}
          title={triggerLabel}
        >
          <Info className="h-4 w-4" />
        </Button>
      </DialogTrigger>

      <DialogContent size="xl" className="max-h-[85vh] overflow-y-auto border-slate-200 bg-white">
        <DialogHeader className="space-y-1.5 text-left">
          <DialogTitle className="text-lg font-semibold text-slate-900">{title}</DialogTitle>
          {description ? (
            <DialogDescription className="text-sm text-slate-500">{description}</DialogDescription>
          ) : null}
        </DialogHeader>

        <div className="space-y-5 py-1">
          {activeStatus ? (
            <div
              className={cn(
                'rounded-md border p-3.5 transition-colors',
                activeStatus.isException
                  ? 'border-rose-200 bg-rose-50/70'
                  : activeStatus.isEditable
                    ? 'border-blue-200 bg-blue-50/60'
                    : 'border-slate-200 bg-slate-50',
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{activeStatus.label}</span>
                  {activeStatus.isEditable ? (
                    <Badge
                      variant="outline"
                      className="rounded-full border-blue-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-blue-700"
                    >
                      <PencilLine className="mr-1 h-3 w-3" />
                      Dapat diperbarui
                    </Badge>
                  ) : null}
                  {activeStatus.isException ? (
                    <Badge
                      variant="outline"
                      className="rounded-full border-rose-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-rose-700"
                    >
                      <AlertTriangle className="mr-1 h-3 w-3" />
                      Status pengecualian / akhir
                    </Badge>
                  ) : null}
                </div>
                {activeStatus.note ? (
                  <span className="text-xs font-medium text-slate-600">{activeStatus.note}</span>
                ) : null}
              </div>
              <p className="mt-1.5 text-sm text-slate-700">{activeStatus.description}</p>
            </div>
          ) : null}

          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Alur Status Utama
            </div>
            <ol className="relative ml-3 space-y-2.5 border-l-2 border-slate-200 pl-5">
              {linearStatuses.map((item, index) => {
                const isActive = item.key === activeStatus?.key;
                const isDone = item.key === 'done';

                return (
                  <li key={item.key} className="relative">
                    <button
                      type="button"
                      onClick={() => setActiveKey(item.key)}
                      className={cn(
                        'w-full rounded-md border p-3 text-left transition-all cursor-pointer',
                        isActive
                          ? 'border-slate-400 bg-slate-50 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70',
                      )}
                    >
                      <span
                        className={cn(
                          'absolute -left-[29px] top-3.5 flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-semibold',
                          isDone
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : isActive
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-300 bg-white text-slate-600',
                        )}
                      >
                        {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : index + 1}
                      </span>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">{item.label}</span>
                        {item.note ? (
                          <Badge
                            variant="outline"
                            className="rounded-full border-blue-200 bg-blue-50 px-2 py-0 text-[11px] font-medium text-blue-700"
                          >
                            {item.note}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{item.description}</p>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          {exceptionStatuses.length > 0 ? (
            <div className="space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Status Cabang / Pengecualian
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {exceptionStatuses.map((item) => {
                  const isActive = item.key === activeStatus?.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveKey(item.key)}
                      className={cn(
                        'rounded-md border p-3 text-left transition-all cursor-pointer',
                        isActive
                          ? 'border-rose-300 bg-rose-50 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-rose-200 hover:bg-rose-50/40',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">{item.label}</span>
                        <Badge
                          variant="outline"
                          className="rounded-full border-rose-200 bg-rose-50 px-2 py-0 text-[11px] font-medium text-rose-700"
                        >
                          Pengecualian
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{item.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {children}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            className="rounded-md border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
