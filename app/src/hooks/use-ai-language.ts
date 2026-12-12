import { useState } from "react";
import { useGetMe } from "@/features/auth/hooks/use-auth";
import { DEFAULT_LANGUAGE, type Language } from "@/features/user/interfaces/user.interface";

/** The signed-in user's preferred language (Greek until they change it in Settings). */
export const useUserLanguage = (): Language => {
  const { data: me } = useGetMe();
  return me?.language ?? DEFAULT_LANGUAGE;
};

/**
 * Language picked for one AI generation: starts at the user's preference and can be switched per panel
 * without touching the preference itself.
 */
export const useAiLanguage = (): [Language, (language: Language) => void] => {
  const userLanguage = useUserLanguage();
  const [picked, setPicked] = useState<Language | null>(null);
  return [picked ?? userLanguage, setPicked];
};
