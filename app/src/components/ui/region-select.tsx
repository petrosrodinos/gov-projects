import { MultiSelect } from "@/components/ui/multi-select";
import { RegionFormOptions } from "@/config/constants/dropdowns/shared/region.options";

interface RegionSelectProps {
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
}

const REGION_OPTIONS = RegionFormOptions.map((r) => ({ id: r.id, label: r.label }));

/** Shared multi-select for NUTS-2 regions, with a select/deselect-all toggle. Use this everywhere a region list is picked. */
export function RegionSelect({ placeholder = "Select regions", "aria-label": ariaLabel = "Regions", ...rest }: RegionSelectProps) {
  return <MultiSelect options={REGION_OPTIONS} placeholder={placeholder} aria-label={ariaLabel} selectAll {...rest} />;
}
