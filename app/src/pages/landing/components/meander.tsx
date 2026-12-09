import { useId, type FC } from "react";
import { cn } from "@/lib/utils";

/** Greek-key (meander) band used as a section divider. Inherits colour from `currentColor`. */
export const Meander: FC<{ className?: string }> = ({ className }) => {
  const id = useId();
  return (
  <svg aria-hidden className={cn("h-5 w-full", className)} preserveAspectRatio="none">
    <defs>
      <pattern id={id} width="28" height="20" patternUnits="userSpaceOnUse">
        <path d="M0 17.5H22V2.5H6V13.5H16V8.5H11" fill="none" stroke="currentColor" strokeWidth="1.25" />
        <path d="M22 17.5H28" fill="none" stroke="currentColor" strokeWidth="1.25" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill={`url(#${id})`} />
  </svg>
  );
};
