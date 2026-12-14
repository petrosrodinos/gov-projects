import type { FC } from "react";
import { SaveButton } from "@/components/ui/save-button";
import { useCanEdit } from "@/pages/opportunities/hooks/use-can-edit";
import { useSetSavedItem } from "../hooks/use-saved-items";
import type { SavedItemType } from "../interfaces/saved-items.interfaces";

interface SaveItemButtonProps {
  type: SavedItemType;
  id: string;
  saved: boolean;
  variant?: "inline" | "block" | "icon";
  className?: string;
}

/** Save / unsave one opportunity, consultation, award or contract for the organization. */
export const SaveItemButton: FC<SaveItemButtonProps> = ({ type, id, saved, variant, className }) => {
  const canEdit = useCanEdit();
  const mutation = useSetSavedItem();
  return <SaveButton itemLabel={type} variant={variant} className={className} saved={saved} disabled={!canEdit} loading={mutation.isPending} onToggle={() => mutation.mutate({ type, id, saved: !saved })} />;
};
