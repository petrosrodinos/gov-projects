import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface Step {
  id: string;
  label: string;
}

interface WorkflowStepperProps {
  steps: Step[];
  current: string;
  /** Steps considered alternative terminal outcomes rendered in the same slot (e.g. BID/NO_BID, WON/LOST). */
  onSelect?: (id: string) => void;
  disabled?: boolean;
  className?: string;
}

/** Horizontal stepper: done = success, current = primary, pending = hairline (DESIGN.MD workflow-stepper). */
export function WorkflowStepper({ steps, current, onSelect, disabled, className }: WorkflowStepperProps) {
  const currentIndex = Math.max(0, steps.findIndex((s) => s.id === current));
  return (
    <ol className={cn("flex w-full items-center gap-1 overflow-x-auto pb-1", className)} aria-label="Workflow">
      {steps.map((step, i) => {
        const done = i < currentIndex;
        const active = i === currentIndex;
        return (
          <li key={step.id} className="flex min-w-fit flex-1 items-center gap-1">
            <button
              type="button"
              disabled={disabled || !onSelect}
              onClick={() => onSelect?.(step.id)}
              aria-current={active ? "step" : undefined}
              className={cn(
                "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-default",
                active && "border-primary bg-primary text-primary-foreground",
                done && "border-success/40 bg-success-soft text-success",
                !active && !done && "border-hairline-strong text-muted-foreground hover:enabled:border-primary hover:enabled:text-primary",
              )}
            >
              {done && <Check className="size-3" aria-hidden />}
              {step.label}
            </button>
            {i < steps.length - 1 && <span className={cn("h-px min-w-3 flex-1", done ? "bg-success/50" : "bg-hairline-strong")} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
