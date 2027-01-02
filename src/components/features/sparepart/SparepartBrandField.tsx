'use client';

import { useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import type { Brand } from '@/@types/brand.types';
import { CreateBrandDialog } from '@/components/features/type-unit/CreateBrandDialog';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SelectAdd } from '@/components/ui/select-add';
import { useBrands } from '@/hooks/useBrand';
import { cn } from '@/lib/utils';

interface SparepartBrandFieldProps {
  value?: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
  popoverId?: string;
}

export function SparepartBrandField({
  value,
  onChange,
  disabled = false,
  popoverId = 'sparepart-brand-popover',
}: SparepartBrandFieldProps) {
  const { data: brandsData, isLoading } = useBrands({
    perPage: 100,
    sort_by: 'name',
    sort_order: 'asc',
  });
  const rawBrands: Brand[] = Array.isArray(brandsData)
    ? brandsData
    : ((brandsData as { data?: Brand[] })?.data ?? []);
  const brands = Array.from(new Map(rawBrands.map((brand) => [brand.id, brand])).values());

  const [open, setOpen] = useState(false);
  const [createBrandOpen, setCreateBrandOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filteredBrands = brands.filter((brand) =>
    brand.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <>
      <SelectAdd
        onAdd={() => setCreateBrandOpen(true)}
        addDisabled={disabled}
        addLabel="Tambah merek"
        addVariant="default"
      >
        <Popover
          open={open}
          onOpenChange={(nextOpen) => {
            setOpen(nextOpen);
            if (!nextOpen) setSearch('');
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              role="combobox"
              aria-expanded={open}
              aria-controls={popoverId}
              disabled={disabled || isLoading}
              className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-transparent px-3 py-2 text-sm ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 min-w-0 font-normal text-left"
            >
              <span className={cn('truncate', !value && 'text-muted-foreground')}>
                {value
                  ? brands.find((brand) => brand.id === Number(value))?.name ?? 'Pilih merek'
                  : isLoading
                    ? 'Memuat merek...'
                    : 'Pilih merek'}
              </span>
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </button>
          </PopoverTrigger>
          <PopoverContent id={popoverId} className="w-[--radix-popover-trigger-width] p-0" align="start">
            <Command shouldFilter={false}>
              <CommandInput
                placeholder="Cari merek..."
                value={search}
                onValueChange={setSearch}
              />
              <CommandList>
                <CommandEmpty>Merek tidak ditemukan.</CommandEmpty>
                <CommandGroup>
                  <CommandItem
                    value="tanpa merek"
                    onSelect={() => {
                      onChange(null);
                      setOpen(false);
                      setSearch('');
                    }}
                  >
                    <Check className={cn('mr-2 h-4 w-4', !value ? 'opacity-100' : 'opacity-0')} />
                    <span className="truncate">Tanpa merek</span>
                  </CommandItem>
                  {filteredBrands.map((brand) => (
                    <CommandItem
                      key={brand.id}
                      value={`${brand.name} ${brand.id}`}
                      onSelect={() => {
                        onChange(Number(brand.id));
                        setOpen(false);
                        setSearch('');
                      }}
                    >
                      <Check
                        className={cn(
                          'mr-2 h-4 w-4',
                          Number(value) === brand.id ? 'opacity-100' : 'opacity-0',
                        )}
                      />
                      <span className="truncate">{brand.name}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </SelectAdd>

      <CreateBrandDialog
        open={createBrandOpen}
        onOpenChange={setCreateBrandOpen}
        onCreated={(brandId) => {
          onChange(Number(brandId));
        }}
      />
    </>
  );
}
