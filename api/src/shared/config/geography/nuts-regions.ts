/**
 * NUTS-2 regions per country (EU NUTS 2021). NUTS is EU-wide, so adding a country only
 * requires adding its region list here — no Greece-specific logic elsewhere.
 */
export interface NutsRegion {
    code: string;
    name_local: string;
    name_en: string;
}

export const NUTS_REGIONS: Record<string, NutsRegion[]> = {
    GR: [
        { code: 'EL30', name_local: 'Αττική', name_en: 'Attica' },
        { code: 'EL41', name_local: 'Βόρειο Αιγαίο', name_en: 'North Aegean' },
        { code: 'EL42', name_local: 'Νότιο Αιγαίο', name_en: 'South Aegean' },
        { code: 'EL43', name_local: 'Κρήτη', name_en: 'Crete' },
        { code: 'EL51', name_local: 'Ανατολική Μακεδονία και Θράκη', name_en: 'Eastern Macedonia and Thrace' },
        { code: 'EL52', name_local: 'Κεντρική Μακεδονία', name_en: 'Central Macedonia' },
        { code: 'EL53', name_local: 'Δυτική Μακεδονία', name_en: 'Western Macedonia' },
        { code: 'EL54', name_local: 'Ήπειρος', name_en: 'Epirus' },
        { code: 'EL61', name_local: 'Θεσσαλία', name_en: 'Thessaly' },
        { code: 'EL62', name_local: 'Ιόνια Νησιά', name_en: 'Ionian Islands' },
        { code: 'EL63', name_local: 'Δυτική Ελλάδα', name_en: 'Western Greece' },
        { code: 'EL64', name_local: 'Στερεά Ελλάδα', name_en: 'Central Greece' },
        { code: 'EL65', name_local: 'Πελοπόννησος', name_en: 'Peloponnese' },
    ],
};

const REGION_INDEX = new Map(Object.values(NUTS_REGIONS).flat().map((r) => [r.code, r]));

/** NUTS-3 (EL431) or NUTS-2 (EL43) → NUTS-2 region code, or null when too coarse. */
export const toRegionCode = (nutsCode: string | null | undefined): string | null => {
    if (!nutsCode || nutsCode.length < 4) return null;
    const code = nutsCode.slice(0, 4).toUpperCase();
    return REGION_INDEX.has(code) ? code : null;
};

export const getRegion = (code: string | null | undefined): NutsRegion | null => (code ? REGION_INDEX.get(code) ?? null : null);
