import type { FC } from "react";
import { SaveButton } from "@/components/ui/save-button";
import { useCanEdit } from "@/pages/opportunities/hooks/use-can-edit";
import { useUpdateConsultationTracking } from "@/features/consultations/hooks/use-consultations";

/** Save / unsave one consultation for the organization (same tracking and the same button as for opportunities). */
export const ConsultationSaveButton: FC<{ id: string; saved: boolean; variant?: "inline" | "block"; className?: string }> = ({ id, saved, variant, className }) => {
  const canEdit = useCanEdit();
  const tracking = useUpdateConsultationTracking();
  return <SaveButton itemLabel="consultation" variant={variant} className={className} saved={saved} disabled={!canEdit} loading={tracking.isPending} onToggle={() => tracking.mutate({ id, is_saved: !saved })} />;
};
