import { useMemo, useState, type FC } from "react";
import { Building2 } from "lucide-react";
import { EntityCombobox } from "@/components/ui/entity-combobox";
import { useAuthorities } from "../hooks/use-reference";

interface AuthoritySelectProps {
  id?: string;
  value?: string;
  valueLabel?: string;
  placeholder?: string;
  onChange: (option: { id: string; name: string } | null) => void;
  className?: string;
}

/** Contracting-authority picker. Loads the full list the first time it is opened. */
export const AuthoritySelect: FC<AuthoritySelectProps> = ({ placeholder = "Any authority", ...props }) => {
  const [opened, setOpened] = useState(false);
  const { data = [], isLoading } = useAuthorities(opened);
  const options = useMemo(() => data.map((a) => ({ id: a.id, name: a.name, meta: [a.authority_type, a.city].filter(Boolean).join(" · ") || null })), [data]);
  return <EntityCombobox {...props} placeholder={placeholder} icon={<Building2 className="size-4 shrink-0 text-muted-foreground" />} options={options} loading={isLoading} onOpenChange={(o) => o && setOpened(true)} />;
};
