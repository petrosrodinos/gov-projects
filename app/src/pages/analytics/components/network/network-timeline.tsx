import type { FC } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

interface NetworkTimelineProps {
  periods: string[];
  period: number | null;
  playing: boolean;
  onPlay: () => void;
  onPause: () => void;
  onSeek: (index: number) => void;
}

/** Time-lapse bar: play contracts in signing order, or drag to any period. */
export const NetworkTimeline: FC<NetworkTimelineProps> = ({ periods, period, playing, onPlay, onPause, onSeek }) => {
  const last = periods.length - 1;
  const disabled = periods.length < 2;
  const label = disabled ? "Not enough history for a time-lapse" : period == null ? `${periods[0]} – ${periods[last]}` : `Signed up to ${periods[period]}`;
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-border bg-surface-soft px-3.5 py-2.5">
      <Button type="button" size="icon" className="size-8 shrink-0 rounded-full" onClick={playing ? onPause : onPlay} disabled={disabled} aria-label={playing ? "Pause time-lapse" : "Play time-lapse"}>
        {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      </Button>
      <Slider className="min-w-0 flex-[1_1_200px]" min={0} max={Math.max(last, 1)} step={1} value={[period ?? last]} onValueChange={([v]) => onSeek(v)} disabled={disabled} aria-label="Show contracts signed up to period" />
      <span className="min-w-[160px] text-[13px] font-medium tabular-nums text-foreground">{label}</span>
      <span className="text-caption text-muted-foreground">Time-lapse</span>
    </div>
  );
};
