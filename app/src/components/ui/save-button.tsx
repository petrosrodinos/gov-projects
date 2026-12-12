import type { FC } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SaveButtonProps {
  saved: boolean;
  onToggle: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** What is being saved, for the accessible name and the block label ("opportunity", "consultation"). */
  itemLabel: string;
  /** `inline`: compact ghost button for card footers. `block`: full-width outline button for detail side rails. `icon`: square outline icon button for page headers. */
  variant?: "inline" | "block" | "icon";
  className?: string;
}

/** The one Save / Saved toggle used for every saveable procurement item (opportunities, consultations). */
export const SaveButton: FC<SaveButtonProps> = ({ saved, onToggle, loading, disabled, itemLabel, variant = "inline", className }) => {
  const icon = !loading && (saved ? <BookmarkCheck className="text-primary" /> : <Bookmark />);
  if (variant === "block") {
    return (
      <Button type="button" variant="outline" className={cn("w-full", className)} aria-pressed={saved} disabled={disabled} loading={loading} onClick={onToggle}>
        {icon}
        {saved ? "Saved" : `Save ${itemLabel}`}
      </Button>
    );
  }
  if (variant === "icon") {
    const label = saved ? "Remove from saved" : `Save ${itemLabel}`;
    return (
      <Button type="button" variant="outline" size="icon" className={className} disabled={disabled} loading={loading} aria-pressed={saved} aria-label={label} title={label} onClick={onToggle}>
        {icon}
      </Button>
    );
  }
  return (
    <Button type="button" variant="ghost" size="sm" className={cn("h-8 px-2", className)} disabled={disabled} loading={loading} aria-pressed={saved} aria-label={saved ? "Remove from saved" : `Save ${itemLabel}`} onClick={onToggle}>
      {icon}
      <span className="hidden sm:inline">{saved ? "Saved" : "Save"}</span>
    </Button>
  );
};
