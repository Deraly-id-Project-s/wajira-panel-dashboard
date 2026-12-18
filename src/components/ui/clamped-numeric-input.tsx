import * as React from 'react';
import { Input } from '@/components/ui/input';

type ClampedNumericInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'max'> & {
  value?: number | null;
  max?: number;
  onChangeValue: (value: number) => void;
};

export function ClampedNumericInput({ value, max, onChangeValue, onChange, ...rest }: ClampedNumericInputProps) {
  const [draft, setDraft] = React.useState<string>(() =>
    value === null || value === undefined ? '' : value.toString(),
  );

  React.useEffect(() => {
    const external = value === null || value === undefined ? '' : value.toString();
    const parsedDraft = draft === '' || draft === '.' ? 0 : parseFloat(draft);
    if (value === null || value === undefined) {
      if (draft !== '') setDraft('');
      return;
    }
    if (parsedDraft !== value) {
      setDraft(external);
    }
  }, [value, draft]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const normalized = e.target.value.replace(/,/g, '.').replace(/[^0-9.]/g, '');
    const firstDot = normalized.indexOf('.');
    let rawStr =
      firstDot === -1
        ? normalized
        : `${normalized.slice(0, firstDot + 1)}${normalized.slice(firstDot + 1).replace(/\./g, '')}`;

    let numeric = rawStr === '' || rawStr === '.' ? 0 : parseFloat(rawStr);
    if (!Number.isFinite(numeric)) numeric = 0;

    // Cap at max if configured
    if (max !== undefined && numeric > max) {
      numeric = max;
      rawStr = max.toString();
    }

    setDraft(rawStr);
    onChangeValue(numeric);
    onChange?.({ ...e, target: { ...e.target, value: rawStr } } as React.ChangeEvent<HTMLInputElement>);
  };

  return <Input type="text" inputMode="decimal" value={draft} onChange={handleChange} {...rest} />;
}
