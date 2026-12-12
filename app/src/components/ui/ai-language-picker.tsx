import type { FC } from "react";
import { Languages } from "lucide-react";
import { LanguageOptions } from "@/config/constants/dropdowns/users/language.options";
import type { Language } from "@/features/user/interfaces/user.interface";
import { cn } from "@/lib/utils";

interface AiLanguagePickerProps {
  value: Language;
  onChange: (language: Language) => void;
  disabled?: boolean;
  className?: string;
  /** Read by screen readers, e.g. "Summary language". */
  label?: string;
}

/** Compact EL / EN switch shown next to every AI generation: picks the language the output is written in. */
export const AiLanguagePicker: FC<AiLanguagePickerProps> = ({ value, onChange, disabled, className, label = "AI output language" }) => (
  <div role="radiogroup" aria-label={label} className={cn("inline-flex h-7 items-center gap-0.5 rounded-md border border-ai-border bg-background p-0.5", disabled && "opacity-60", className)}>
    <Languages className="mx-1 size-3.5 text-muted-foreground" aria-hidden />
    {LanguageOptions.map((o) => {
      const selected = o.id === value;
      return (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={selected}
          aria-label={o.label}
          title={o.label}
          disabled={disabled}
          onClick={() => !selected && onChange(o.id)}
          className={cn(
            "h-full rounded-sm px-2 text-[11px] font-semibold tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed",
            selected ? "bg-ai text-ai-foreground" : "text-muted-foreground hover:bg-ai-soft hover:text-ai",
          )}
        >
          {o.short}
        </button>
      );
    })}
  </div>
);
