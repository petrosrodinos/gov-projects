import { useEffect } from "react";

/** Warns before closing/reloading the tab while there are unsaved changes. */
export const useBeforeUnload = (enabled: boolean) => {
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [enabled]);
};
