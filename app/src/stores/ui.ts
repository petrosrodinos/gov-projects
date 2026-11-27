import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";

interface AssistantContext {
  project_id?: string;
  opportunity_id?: string;
  label?: string;
}

interface UiStore {
  assistantOpen: boolean;
  assistantContext: AssistantContext;
  assistantConversationId: string | null;
  commandOpen: boolean;
  disclaimerDismissed: boolean;
  setAssistantOpen(open: boolean): void;
  openAssistant(context?: AssistantContext): void;
  setAssistantContext(context: AssistantContext): void;
  setAssistantConversationId(id: string | null): void;
  setCommandOpen(open: boolean): void;
  dismissDisclaimer(): void;
}

const STORE_KEY = "ui";

export const useUiStore = create<UiStore>()(
  devtools(
    persist(
      (set) => ({
        assistantOpen: false,
        assistantContext: {},
        assistantConversationId: null,
        commandOpen: false,
        disclaimerDismissed: false,
        setAssistantOpen: (open) => set({ assistantOpen: open }),
        openAssistant: (context) => set((s) => ({ assistantOpen: true, assistantContext: context ?? s.assistantContext, assistantConversationId: context ? null : s.assistantConversationId })),
        setAssistantContext: (context) => set({ assistantContext: context }),
        setAssistantConversationId: (id) => set({ assistantConversationId: id }),
        setCommandOpen: (open) => set({ commandOpen: open }),
        dismissDisclaimer: () => set({ disclaimerDismissed: true }),
      }),
      // Disclaimer dismissal is per session only (DESIGN.MD) — not persisted.
      { name: STORE_KEY, partialize: (s) => ({ assistantOpen: s.assistantOpen }) },
    ),
  ),
);

export const getUiStoreState = () => useUiStore.getState();
