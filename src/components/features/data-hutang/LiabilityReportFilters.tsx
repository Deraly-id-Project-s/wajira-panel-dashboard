import type { DateRange } from 'react-day-picker';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { LiabilityStatusFilter } from '@/services/liability.service';

export type PostedStatusFilter = 'all' | 'true' | 'false';

interface LiabilityReportFiltersProps {
  date?: DateRange;
  onDateChange: (next?: DateRange) => void;
  liabilityStatus: LiabilityStatusFilter;
  onLiabilityStatusChange: (value: LiabilityStatusFilter) => void;
  postedStatus: PostedStatusFilter;
  onPostedStatusChange: (value: PostedStatusFilter) => void;
}

export function LiabilityReportFilters({
  date,
  onDateChange,
  liabilityStatus,
  onLiabilityStatusChange,
  postedStatus,
  onPostedStatusChange,
}: LiabilityReportFiltersProps) {
  return (
    <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
      <Select value={liabilityStatus} onValueChange={(val) => onLiabilityStatusChange(val as LiabilityStatusFilter)}>
        <SelectTrigger className="h-9 w-full sm:w-[170px] bg-white">
          <SelectValue placeholder="Status Pembayaran" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="unpaid">Belum Lunas (Default)</SelectItem>
          <SelectItem value="paid">Sudah Lunas</SelectItem>
          <SelectItem value="all">Semua Status</SelectItem>
        </SelectContent>
      </Select>

      <Select value={postedStatus} onValueChange={(val) => onPostedStatusChange(val as PostedStatusFilter)}>
        <SelectTrigger className="h-9 w-full sm:w-[170px] bg-white">
          <SelectValue placeholder="Status Posting" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Semua Posting</SelectItem>
          <SelectItem value="true">Sudah Diposting</SelectItem>
          <SelectItem value="false">Belum Diposting</SelectItem>
        </SelectContent>
      </Select>

      <DatePickerWithRange
        date={date}
        onChange={onDateChange}
        placeholder="Pilih rentang tanggal"
        className="w-full sm:w-[250px]"
      />
    </div>
  );
}
