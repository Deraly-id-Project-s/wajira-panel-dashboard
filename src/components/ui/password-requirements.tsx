import React from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PasswordRule {
  key: string;
  label: string;
  test: (password: string) => boolean;
}

export const DEFAULT_PASSWORD_RULES: PasswordRule[] = [
  {
    key: 'min_length',
    label: 'Minimal 8 karakter',
    test: (value) => value.length >= 8,
  },
  {
    key: 'has_number',
    label: 'Minimal 1 angka',
    test: (value) => /[0-9]/.test(value),
  },
  {
    key: 'has_symbol',
    label: 'Minimal 1 simbol',
    test: (value) => /[^a-zA-Z0-9]/.test(value),
  },
];

export interface PasswordRequirementsProps {
  password?: string;
  rules?: PasswordRule[];
  className?: string;
}

export function PasswordRequirements({
  password = '',
  rules = DEFAULT_PASSWORD_RULES,
  className,
}: PasswordRequirementsProps) {
  return (
    <ul
      className={cn(
        'mt-2 space-y-1.5 rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs',
        className,
      )}
    >
      {rules.map((rule) => {
        const passed = rule.test(password);
        return (
          <li
            key={rule.key}
            className={cn(
              'flex items-center gap-2 transition-colors duration-150',
              passed ? 'font-medium text-emerald-700' : 'text-slate-500',
            )}
          >
            {passed ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            )}
            <span>{rule.label}</span>
          </li>
        );
      })}
    </ul>
  );
}
