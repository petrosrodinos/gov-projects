import { useCallback, useEffect, useMemo, useState } from "react";
import type { ProposalSection, ProposalVersion } from "@/features/proposals/interfaces/proposals.interfaces";

/** Local (unsaved) editing state for a proposal version. UI state only — no API calls. */
export const useProposalDraft = (version: ProposalVersion | undefined) => {
  const [sections, setSections] = useState<ProposalSection[]>([]);
  const [price, setPrice] = useState<number | null>(null);

  // Re-initialise only when a different version is loaded (not on background refetches).
  useEffect(() => {
    if (!version) return;
    setSections(version.sections ?? []);
    setPrice(version.price ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version?.id]);

  const isDirty = useMemo(() => !!version && (price !== (version.price ?? null) || JSON.stringify(sections) !== JSON.stringify(version.sections ?? [])), [version, sections, price]);

  /** Manual edit: the section is no longer an untouched AI draft. */
  const editContent = useCallback((key: string, content: string) => setSections((prev) => prev.map((s) => (s.key === key ? { ...s, content, generated_by_ai: false } : s))), []);
  const setApproved = useCallback((key: string, approved: boolean) => setSections((prev) => prev.map((s) => (s.key === key ? { ...s, approved } : s))), []);
  const replaceSection = useCallback((section: ProposalSection) => setSections((prev) => prev.map((s) => (s.key === section.key ? section : s))), []);
  const reset = useCallback(() => {
    if (!version) return;
    setSections(version.sections ?? []);
    setPrice(version.price ?? null);
  }, [version]);

  return { sections, price, setPrice, isDirty, editContent, setApproved, replaceSection, reset };
};
