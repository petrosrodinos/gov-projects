import { useCallback, useEffect, useRef, useState } from "react";

const STEP_MS = 450;

/**
 * Time-lapse state for the network canvas. `period` is an index into the response's
 * `periods`, or null for "whole window". Playing steps one period at a time and stops at the end.
 */
export const useNetworkTimeline = (periodCount: number) => {
  const [period, setPeriod] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setPlaying(false);
  }, []);

  const play = useCallback(() => {
    if (periodCount < 2) return;
    stop();
    setPeriod((p) => (p == null || p >= periodCount - 1 ? 0 : p));
    setPlaying(true);
    timer.current = setInterval(() => {
      setPeriod((p) => {
        const next = (p ?? 0) + 1;
        if (next >= periodCount - 1) {
          if (timer.current) clearInterval(timer.current);
          timer.current = null;
          setPlaying(false);
          return null;
        }
        return next;
      });
    }, STEP_MS);
  }, [periodCount, stop]);

  const seek = useCallback(
    (index: number) => {
      stop();
      setPeriod(index >= periodCount - 1 ? null : index);
    },
    [periodCount, stop],
  );

  // New data (filters changed) resets the time-lapse.
  useEffect(() => {
    stop();
    setPeriod(null);
  }, [periodCount, stop]);

  useEffect(() => () => stop(), [stop]);

  return { period, playing, play, stop, seek };
};
