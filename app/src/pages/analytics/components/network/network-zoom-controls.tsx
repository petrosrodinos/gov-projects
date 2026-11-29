import type { FC } from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface NetworkZoomControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  fitLabel?: string;
  /** Absolutely positioned in the canvas corner (default); false when the parent places it. */
  floating?: boolean;
}

const Control: FC<{ label: string; onClick: () => void; children: React.ReactNode }> = ({ label, onClick, children }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button type="button" variant="ghost" size="icon" className="size-8 rounded-none first:rounded-t-md last:rounded-b-md" onClick={onClick} aria-label={label}>
        {children}
      </Button>
    </TooltipTrigger>
    <TooltipContent side="left">{label}</TooltipContent>
  </Tooltip>
);

/** Floating zoom controls for the network canvas (bottom-right). */
export const NetworkZoomControls: FC<NetworkZoomControlsProps> = ({ onZoomIn, onZoomOut, onFit, fitLabel = "Fit to screen", floating = true }) => (
  <TooltipProvider delayDuration={200}>
    <div className={cn("flex flex-col divide-y divide-border overflow-hidden rounded-md border border-border bg-card shadow-sm", floating && "absolute right-3 bottom-3 z-10")}>
      <Control label="Zoom in" onClick={onZoomIn}>
        <Plus className="size-4" />
      </Control>
      <Control label="Zoom out" onClick={onZoomOut}>
        <Minus className="size-4" />
      </Control>
      <Control label={fitLabel} onClick={onFit}>
        <Maximize className="size-4" />
      </Control>
    </div>
  </TooltipProvider>
);
