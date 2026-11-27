/** NUTS-2 regions (Greece). Mirrors api shared/config/geography/nuts-regions.ts. */
export const RegionFormOptions: { id: string; label: string; local: string }[] = [
  { id: "EL30", label: "Attica", local: "Αττική" },
  { id: "EL41", label: "North Aegean", local: "Βόρειο Αιγαίο" },
  { id: "EL42", label: "South Aegean", local: "Νότιο Αιγαίο" },
  { id: "EL43", label: "Crete", local: "Κρήτη" },
  { id: "EL51", label: "Eastern Macedonia and Thrace", local: "Ανατολική Μακεδονία και Θράκη" },
  { id: "EL52", label: "Central Macedonia", local: "Κεντρική Μακεδονία" },
  { id: "EL53", label: "Western Macedonia", local: "Δυτική Μακεδονία" },
  { id: "EL54", label: "Epirus", local: "Ήπειρος" },
  { id: "EL61", label: "Thessaly", local: "Θεσσαλία" },
  { id: "EL62", label: "Ionian Islands", local: "Ιόνια Νησιά" },
  { id: "EL63", label: "Western Greece", local: "Δυτική Ελλάδα" },
  { id: "EL64", label: "Central Greece", local: "Στερεά Ελλάδα" },
  { id: "EL65", label: "Peloponnese", local: "Πελοπόννησος" },
];

export const RegionFilterOptions: { id: string; label: string }[] = [{ id: "all", label: "All regions" }, ...RegionFormOptions];

export const getRegionLabel = (code: string | null | undefined): string | null => (code ? RegionFormOptions.find((r) => r.id === code)?.label ?? code : null);
