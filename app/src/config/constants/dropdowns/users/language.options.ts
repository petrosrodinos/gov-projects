import type { Language } from "@/features/user/interfaces/user.interface";

/** Labels are written in their own language so each is recognisable whatever the current UI language. */
export const LanguageOptions: { id: Language; label: string; short: string; description: string }[] = [
  { id: "el", label: "Ελληνικά", short: "EL", description: "Greek — the default for everyone" },
  { id: "en", label: "English", short: "EN", description: "Αγγλικά" },
];

export const getLanguageLabel = (id: Language | null | undefined) => LanguageOptions.find((o) => o.id === id)?.label ?? "";
