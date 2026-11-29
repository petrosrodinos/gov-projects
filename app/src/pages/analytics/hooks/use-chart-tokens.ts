import { useEffect, useState } from "react";

export interface ChartTokens {
  foreground: string;
  body: string;
  muted: string;
  card: string;
  border: string;
  hairlineStrong: string;
  primary: string;
  success: string;
  warning: string;
  danger: string;
  chart: string[];
}

const read = (): ChartTokens => {
  const s = getComputedStyle(document.documentElement);
  const v = (name: string) => s.getPropertyValue(name).trim();
  return {
    foreground: v("--foreground"),
    body: v("--body"),
    muted: v("--muted-foreground"),
    card: v("--card"),
    border: v("--border"),
    hairlineStrong: v("--hairline-strong"),
    primary: v("--primary"),
    success: v("--success"),
    warning: v("--warning"),
    danger: v("--danger"),
    chart: [1, 2, 3, 4, 5, 6].map((i) => v(`--chart-${i}`)),
  };
};

/**
 * Resolved colour tokens for canvas charts (ECharts cannot read CSS variables). Re-reads when
 * the theme changes (class or data-theme on <html>, or the OS preference).
 */
export const useChartTokens = (): ChartTokens => {
  const [tokens, setTokens] = useState(read);
  useEffect(() => {
    const update = () => setTokens(read());
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", update);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
    };
  }, []);
  return tokens;
};
