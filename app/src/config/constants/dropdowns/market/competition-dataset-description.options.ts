import { CompetitionDatasets, type CompetitionDataset } from "@/features/historical/interfaces/historical.interfaces";

/** Help copy for the Competitions tabs (awards → contracts → payments). Labels live in market-form.options.ts. */
export const CompetitionDatasetDescriptionOptions: Record<CompetitionDataset, string> = {
  [CompetitionDatasets.AWARDS]:
    "Award decision (Κατακύρωση): the authority's official decision on who won a tender and for how much. Compare the award value with the budget to see how far winners go under it.",
  [CompetitionDatasets.CONTRACTS]:
    "Signed contract (Σύμβαση): the agreement signed with the winner after the award. Shows what is actually committed and when it ends. A contract ending soon often means a new tender is coming.",
  [CompetitionDatasets.PAYMENTS]:
    "Payment (Εντολή πληρωμής): an actual transfer of money to the supplier under a contract. One contract usually has many payments. Shows how much has really been spent.",
};

export const CompetitionDatasetFlowNote =
  "One tender → one award → one contract → many payments. Amounts can differ between steps (negotiation, lots), and not every authority publishes every step.";

export const getCompetitionDatasetDescription = (id: CompetitionDataset): string => CompetitionDatasetDescriptionOptions[id];
