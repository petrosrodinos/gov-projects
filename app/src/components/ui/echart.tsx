import { useEffect, useRef, type FC } from "react";
import * as echarts from "echarts/core";
import { GraphChart, SankeyChart } from "echarts/charts";
import { TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { ECElementEvent, EChartsCoreOption } from "echarts/core";
import { cn } from "@/lib/utils";

echarts.use([SankeyChart, GraphChart, TooltipComponent, CanvasRenderer]);

export type EChartEvent = ECElementEvent;
export type EChartInstance = echarts.ECharts;

export interface EChartProps {
  option: EChartsCoreOption;
  /** Accessible description of what the chart shows. */
  ariaLabel: string;
  /** Replace the whole option instead of merging (use when the chart type changes). */
  notMerge?: boolean;
  onClick?: (event: EChartEvent) => void;
  onDoubleClick?: (event: EChartEvent) => void;
  /** Click on empty canvas (no chart element under the pointer). */
  onBlankClick?: () => void;
  /** Receives the chart instance once created (for zoom controls and other imperative actions). */
  onReady?: (chart: EChartInstance | null) => void;
  className?: string;
}

/**
 * Thin ECharts host (Sankey + graph registered). Resizes with its container and disposes on
 * unmount. Colours must be passed in the option — read them from CSS tokens so both themes work.
 */
export const EChart: FC<EChartProps> = ({ option, ariaLabel, notMerge, onClick, onDoubleClick, onBlankClick, onReady, className }) => {
  const ref = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const handlers = useRef({ onClick, onDoubleClick, onBlankClick, onReady });
  handlers.current = { onClick, onDoubleClick, onBlankClick, onReady };

  useEffect(() => {
    if (!ref.current) return;
    const instance = echarts.init(ref.current, null, { renderer: "canvas" });
    chart.current = instance;
    instance.on("click", (e) => handlers.current.onClick?.(e as ECElementEvent));
    instance.on("dblclick", (e) => handlers.current.onDoubleClick?.(e as ECElementEvent));
    instance.getZr().on("click", (e) => {
      if (!e.target) handlers.current.onBlankClick?.();
    });
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(ref.current);
    handlers.current.onReady?.(instance);
    return () => {
      observer.disconnect();
      handlers.current.onReady?.(null);
      instance.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    chart.current?.setOption(option, { notMerge });
  }, [option, notMerge]);

  return <div ref={ref} role="img" aria-label={ariaLabel} className={cn("h-full w-full", className)} />;
};
