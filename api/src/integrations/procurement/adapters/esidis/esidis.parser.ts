/**
 * Label-based extractor for the official ESIDIS tender summary page (Oracle ADF).
 * We never depend on DOM structure/ids: the page is flattened to text segments and
 * values are read by their visible Greek labels. If none of the expected labels are
 * present the parser returns null so the caller fails gracefully instead of storing
 * corrupted data.
 */

const ENTITY_MAP: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", hellip: '…' };

export const decodeEntities = (value: string): string =>
    value
        .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
        .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
        .replace(/&([a-z]+);/gi, (m, name) => ENTITY_MAP[name.toLowerCase()] ?? m);

export const toSegments = (html: string): string[] =>
    decodeEntities(
        html
            .replace(/<script[\s\S]*?<\/script>/gi, ' ')
            .replace(/<style[\s\S]*?<\/style>/gi, ' ')
            .replace(/<[^>]+>/g, '|'),
    )
        .split('|')
        .map((s) => s.replace(/\s+/g, ' ').trim())
        .filter(Boolean);

export const EsidisFields = {
    TITLE: 'title',
    SHORT_TITLE: 'short_title',
    SYSTEM_NUMBER: 'system_number',
    CPV: 'cpv',
    DESCRIPTION: 'description',
    AUTHORITY: 'authority',
    LOCATION: 'location',
    BUDGET: 'budget',
    BUDGET_WITH_VAT: 'budget_with_vat',
    PUBLISHED: 'published',
    DEADLINE: 'deadline',
    AWARD_AMOUNT: 'award_amount',
    FUNDING: 'funding',
    TECHNICAL_OPENING: 'technical_opening',
    FINANCIAL_OPENING: 'financial_opening',
} as const;

const LABELS: [RegExp, string][] = [
    [/^Συνοπτικός Τίτλος(\/Αρ\. Διακήρυξης)?$/, EsidisFields.SHORT_TITLE],
    [/^(Τίτλος\/Αντικείμενο|Τίτλος Έργου\/Μελέτη)$/, EsidisFields.TITLE],
    [/^(Α\/Α Διαγωνιστικής Διαδικασίας|ΑΑ Συστήματος)$/, EsidisFields.SYSTEM_NUMBER],
    [/^Κωδικός CPV$/, EsidisFields.CPV],
    [/^Πρόσθετη περιγραφή ειδών\/Υπηρεσιών$/, EsidisFields.DESCRIPTION],
    [/^Αναθέτουσα Αρχή(\/Αναθέτων Φορέας)?$/, EsidisFields.AUTHORITY],
    [/^(Τόπος Παράδοσης|Τοποθεσίες Έργου)$/, EsidisFields.LOCATION],
    [/^Προϋπολογισμός \(€ χωρίς ΦΠΑ\)$/, EsidisFields.BUDGET],
    [/^Συνολικός Προϋπολογισμός \(με ΦΠΑ\)$/, EsidisFields.BUDGET_WITH_VAT],
    [/^(Ημ\/νία Δημοσίευσης στο Portal|Ημερομηνία Δημοσίευσης)$/, EsidisFields.PUBLISHED],
    [/^Καταληκτική Ημ\/νία Υποβολ(ών|ής Προσφορών)$/, EsidisFields.DEADLINE],
    [/^(Οριστικό )?Ποσό Κατακύρωσης$/, EsidisFields.AWARD_AMOUNT],
    [/^Χρηματοδοτήσεις$/, EsidisFields.FUNDING],
    [/^Ημ\/νία Τεχνικής Αποσφράγισης$/, EsidisFields.TECHNICAL_OPENING],
    [/^Ημ\/νία Οικονομικής Αποσφράγισης$/, EsidisFields.FINANCIAL_OPENING],
];

const matchLabel = (label: string): string | null => LABELS.find(([re]) => re.test(label.trim()))?.[1] ?? null;

const NOT_FOUND_MARKER = 'Δεν υφίσταται ηλεκτρονική διαγωνιστική διαδικασία';

export type EsidisParseResult = { status: 'ok'; fields: Record<string, string> } | { status: 'not_found' } | { status: 'unrecognized' };

export const parseEsidisPage = (html: string): EsidisParseResult => {
    if (html.includes(NOT_FOUND_MARKER) || decodeEntities(html).includes(NOT_FOUND_MARKER)) return { status: 'not_found' };

    const segments = toSegments(html);
    const fields: Record<string, string> = {};

    for (let i = 0; i < segments.length; i++) {
        const segment = segments[i];
        const colon = segment.indexOf(':');
        if (colon <= 0) continue;
        const field = matchLabel(segment.slice(0, colon));
        if (!field || fields[field] !== undefined) continue;

        let value = segment.slice(colon + 1).trim();
        if (!value) {
            const next = segments[i + 1];
            const nextIsLabel = next && next.includes(':') && matchLabel(next.slice(0, next.indexOf(':')));
            value = next && !nextIsLabel ? next : '';
        }
        fields[field] = value;
    }

    const recognized = [EsidisFields.SYSTEM_NUMBER, EsidisFields.CPV, EsidisFields.DEADLINE, EsidisFields.AUTHORITY].filter((f) => fields[f] !== undefined);
    return recognized.length >= 2 ? { status: 'ok', fields } : { status: 'unrecognized' };
};
