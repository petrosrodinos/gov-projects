import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { setSavedItem } from "../services/saved-items.services";
import { SavedItemTypes, type SavedItemType } from "../interfaces/saved-items.interfaces";

const SAVED_TOAST: Record<SavedItemType, string> = { opportunity: "Opportunity saved", consultation: "Consultation saved", award: "Award saved", contract: "Contract saved" };

/** Query keys that embed `is_saved` (lists, details) or count saved items (dashboard). */
const SAVED_QUERY_KEYS: Record<SavedItemType, string[]> = {
  [SavedItemTypes.OPPORTUNITY]: ["opportunities", "opportunity", "dashboard"],
  [SavedItemTypes.CONSULTATION]: ["consultations", "consultation"],
  [SavedItemTypes.AWARD]: ["historical-awards", "historical-award"],
  [SavedItemTypes.CONTRACT]: ["historical-contracts", "historical-contract"],
};

/** The one mutation behind every Save / Saved toggle. */
export const useSetSavedItem = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: setSavedItem,
    onSuccess: (_, { type, saved }) => {
      SAVED_QUERY_KEYS[type].forEach((key) => qc.invalidateQueries({ queryKey: [key] }));
      toast({ title: saved ? SAVED_TOAST[type] : "Removed from saved", duration: 1800 });
    },
    onError: (error: Error) => toast({ title: "Could not update saved items", description: error.message, variant: "error" }),
  });
};
