import React from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { UserLogAction, UserLogState, UserLogType } from '@/@types/user-log.types';

interface BadgeMeta {
  label: string;
  className: string;
}

const TYPE_META_MAP: Record<UserLogType, BadgeMeta> = {
  auth: {
    label: 'Auth',
    className: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  model: {
    label: 'Model',
    className: 'border-violet-200 bg-violet-50 text-violet-700',
  },
  system: {
    label: 'System',
    className: 'border-slate-200 bg-slate-100 text-slate-700',
  },
};

const ACTION_META_MAP: Record<UserLogAction, BadgeMeta> = {
  create: {
    label: 'Create',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  update: {
    label: 'Update',
    className: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  delete: {
    label: 'Delete',
    className: 'border-rose-200 bg-rose-50 text-rose-700',
  },
  login: {
    label: 'Login',
    className: 'border-blue-200 bg-blue-50 text-blue-700',
  },
  logout: {
    label: 'Logout',
    className: 'border-zinc-200 bg-zinc-100 text-zinc-700',
  },
};

const STATE_META_MAP: Record<UserLogState, BadgeMeta> = {
  success: {
    label: 'Success',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  soft_deleted: {
    label: 'Soft Deleted',
    className: 'border-rose-200 bg-rose-50 text-rose-700',
  },
};

export const USER_LOG_TYPE_OPTIONS: Array<{ value: UserLogType; label: string }> = [
  { value: 'auth', label: 'Auth' },
  { value: 'model', label: 'Model' },
  { value: 'system', label: 'System' },
];

export const USER_LOG_ACTION_OPTIONS: Array<{ value: UserLogAction; label: string }> = [
  { value: 'create', label: 'Create' },
  { value: 'update', label: 'Update' },
  { value: 'delete', label: 'Delete' },
  { value: 'login', label: 'Login' },
  { value: 'logout', label: 'Logout' },
];

export const USER_LOG_STATE_OPTIONS: Array<{ value: UserLogState; label: string }> = [
  { value: 'success', label: 'Success' },
  { value: 'soft_deleted', label: 'Soft Deleted' },
];

function renderEnumBadge<T extends string>(
  value: T | string | null | undefined,
  map: Record<string, BadgeMeta>,
  extraClassName?: string,
) {
  if (!value) return <span className="text-muted-foreground">-</span>;
  const meta = map[value] ?? {
    label: String(value),
    className: 'border-slate-200 bg-slate-50 text-slate-700',
  };

  return (
    <Badge
      variant="outline"
      className={cn('font-medium whitespace-nowrap', meta.className, extraClassName)}
    >
      {meta.label}
    </Badge>
  );
}

export function UserLogTypeBadge({
  type,
  className,
}: {
  type?: UserLogType | string | null;
  className?: string;
}) {
  return renderEnumBadge(type, TYPE_META_MAP, className);
}

export function UserLogActionBadge({
  action,
  className,
}: {
  action?: UserLogAction | string | null;
  className?: string;
}) {
  return renderEnumBadge(action, ACTION_META_MAP, className);
}

export function UserLogStateBadge({
  state,
  className,
}: {
  state?: UserLogState | string | null;
  className?: string;
}) {
  return renderEnumBadge(state, STATE_META_MAP, className);
}
