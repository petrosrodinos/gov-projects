import { useMemo, useState, type FC } from "react";
import { Truck } from "lucide-react";
import { EntityCombobox } from "@/components/ui/entity-combobox";
import { useSuppliers } from "../hooks/use-reference";

interface SupplierSelectProps {
  id?: string;
  value?: string;
  valueLabel?: string;
  placeholder?: string;
  onChange: (option: { id: string; name: string } | null) => void;
  className?: string;
}

/** Supplier picker. Loads the full list the first time it is opened. */
export const SupplierSelect: FC<SupplierSelectProps> = ({ placeholder = "Any supplier", ...props }) => {
  const [opened, setOpened] = useState(false);
  const { data = [], isLoading } = useSuppliers(opened);
  const options = useMemo(() => data.map((s) => ({ id: s.id, name: s.name })), [data]);
  return <EntityCombobox {...props} placeholder={placeholder} icon={<Truck className="size-4 shrink-0 text-muted-foreground" />} options={options} loading={isLoading} onOpenChange={(o) => o && setOpened(true)} />;
};
