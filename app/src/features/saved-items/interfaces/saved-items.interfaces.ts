/** Kinds of item an organization can save (api SavedItemType, lower-cased in URLs). */
export const SavedItemTypes = { OPPORTUNITY: "opportunity", CONSULTATION: "consultation", AWARD: "award", CONTRACT: "contract" } as const;
export type SavedItemType = (typeof SavedItemTypes)[keyof typeof SavedItemTypes];
