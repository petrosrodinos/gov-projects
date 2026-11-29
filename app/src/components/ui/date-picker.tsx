import { useState, type FC } from "react";
import { format, isValid, parse } from "date-fns";
import type { DateRange } from "react-day-picker";
import { CalendarIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** Dates cross the component boundary as `YYYY-MM-DD` strings (same format `<input type="date">` used). */
const ISO = "yyyy-MM-dd";
const DISPLAY = "dd/MM/yyyy";

const toDate = (v?: string | null): Date | undefined => {
  if (!v) return undefined;
  const d = parse(v, ISO, new Date()); // local time — avoids the UTC off-by-one of new Date("YYYY-MM-DD")
  return isValid(d) ? d : undefined;
};
const toIso = (d?: Date) => (d ? format(d, ISO) : undefined);

const CALENDAR_RANGE = { startMonth: new Date(2000, 0), endMonth: new Date(new Date().getFullYear() + 5, 11) };

interface TriggerProps {
  id?: string;
  label: string;
  text?: string;
  placeholder: string;
  disabled?: boolean;
  open: boolean;
  className?: string;
  onClear?: () => void;
}

const PickerTrigger = ({ id, label, text, placeholder, disabled, open, className, onClear }: TriggerProps) => (
  <div className={cn("flex items-center gap-1", className)}>
    <PopoverTrigger asChild>
      <Button id={id} type="button" variant="outline" disabled={disabled} aria-label={label} aria-expanded={open} className={cn("h-9 min-w-0 flex-1 justify-start gap-2 bg-card px-3 font-normal tabular-nums", !text && "text-muted-foreground")}>
        <CalendarIcon className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate">{text ?? placeholder}</span>
      </Button>
    </PopoverTrigger>
    {text && onClear && !disabled && (
      <Button type="button" variant="ghost" size="icon" className="size-9 shrink-0" onClick={onClear} aria-label={`Clear ${label.toLowerCase()}`}>
        <X />
      </Button>
    )}
  </div>
);

interface DatePickerProps {
  value?: string | null;
  onChange: (value: string | undefined) => void;
  id?: string;
  /** Accessible name, e.g. "Due date". */
  label?: string;
  placeholder?: string;
  /** Earliest / latest selectable day (`YYYY-MM-DD`). */
  min?: string;
  max?: string;
  disabled?: boolean;
  /** Show a clear (×) button when a date is set. Default true. */
  clearable?: boolean;
  className?: string;
}

/** Single-date picker: shadcn Popover + Calendar. */
export const DatePicker: FC<DatePickerProps> = ({ value, onChange, id, label = "Date", placeholder = "Pick a date", min, max, disabled, clearable = true, className }) => {
  const [open, setOpen] = useState(false);
  const selected = toDate(value);
  const minDate = toDate(min);
  const maxDate = toDate(max);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PickerTrigger id={id} label={label} text={selected ? format(selected, DISPLAY) : undefined} placeholder={placeholder} disabled={disabled} open={open} className={className} onClear={clearable ? () => onChange(undefined) : undefined} />
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          captionLayout="dropdown"
          {...CALENDAR_RANGE}
          selected={selected}
          defaultMonth={selected ?? maxDate ?? minDate}
          disabled={[...(minDate ? [{ before: minDate }] : []), ...(maxDate ? [{ after: maxDate }] : [])]}
          onSelect={(d) => {
            onChange(toIso(d));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
};

export interface DateRangeValue {
  from?: string;
  to?: string;
}

interface DateRangePickerProps {
  value?: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
  id?: string;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  clearable?: boolean;
  className?: string;
}

/** Date-range picker (two months): shadcn Popover + Calendar in range mode. */
export const DateRangePicker: FC<DateRangePickerProps> = ({ value, onChange, id, label = "Date range", placeholder = "Pick a date range", disabled, clearable = true, className }) => {
  const [open, setOpen] = useState(false);
  const from = toDate(value?.from);
  const to = toDate(value?.to);
  const text = from ? `${format(from, DISPLAY)}${to ? ` – ${format(to, DISPLAY)}` : " – …"}` : to ? `… – ${format(to, DISPLAY)}` : undefined;
  const selected: DateRange | undefined = from || to ? { from, to } : undefined;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PickerTrigger id={id} label={label} text={text} placeholder={placeholder} disabled={disabled} open={open} className={className} onClear={clearable ? () => onChange({}) : undefined} />
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          captionLayout="dropdown"
          {...CALENDAR_RANGE}
          numberOfMonths={2}
          selected={selected}
          defaultMonth={from ?? to}
          onSelect={(range) => {
            onChange({ from: toIso(range?.from), to: toIso(range?.to) });
            if (range?.from && range.to && range.from.getTime() !== range.to.getTime()) setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
};
