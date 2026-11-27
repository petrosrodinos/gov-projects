import { AlertTriangle, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DisclaimerBannerProps {
  onDismiss?: () => void;
  className?: string;
  children?: React.ReactNode;
}

/** Legal disclaimer strip (DESIGN.MD disclaimer-banner). Dismissible per session. */
export function DisclaimerBanner({ onDismiss, className, children }: DisclaimerBannerProps) {
  return (
    <div role="note" className={cn("flex items-start gap-2.5 rounded-md bg-warning-soft px-3.5 py-2.5 text-[13px] text-foreground", className)}>
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <p className="flex-1">{children ?? "This platform is not the official procurement system. Confirm deadlines and documents on the official platform before submitting an offer."}</p>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="rounded p-0.5 text-muted-foreground hover:text-foreground" aria-label="Dismiss disclaimer">
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}
