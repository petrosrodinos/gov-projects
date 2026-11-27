/** Normalizes Greek/Latin text for matching: lowercase, no accents, no punctuation. */
export const normalizeText = (value: string | null | undefined): string =>
    (value ?? '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/ς/g, 'σ') // final sigma → sigma
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();

export const tokenize = (value: string): string[] => normalizeText(value).split(' ').filter((t) => t.length > 2);

/** Jaccard similarity of token sets (0–1). */
export const tokenSimilarity = (a: string, b: string): number => {
    const ta = new Set(tokenize(a));
    const tb = new Set(tokenize(b));
    if (!ta.size || !tb.size) return 0;
    let inter = 0;
    ta.forEach((t) => {
        if (tb.has(t)) inter++;
    });
    return inter / (ta.size + tb.size - inter);
};

export const truncate = (value: string, max: number): string => (value.length > max ? `${value.slice(0, max)}…` : value);

export const slugify = (value: string): string => {
    const slug = normalizeText(value)
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9Ͱ-Ͽ-]/g, '')
        .slice(0, 60);
    return slug || 'organization';
};

const CPV_PATTERN = /\b(\d{8})-(\d)\b/g;

/** Extracts CPV codes (e.g. "72230000-6") mentioned in free text. */
export const extractCpvCodes = (value: string | null | undefined): string[] =>
    Array.from(new Set(Array.from((value ?? '').matchAll(CPV_PATTERN)).map((m) => `${m[1]}-${m[2]}`)));

/** CPV "72230000-6" → significant prefix used for hierarchy matching ("7223"). */
export const cpvPrefix = (code: string): string => {
    const digits = code.split('-')[0] ?? '';
    const stripped = digits.replace(/0+$/, '');
    return stripped.length >= 2 ? stripped : digits.slice(0, 2);
};

/** True when `code` equals or descends from `ancestor` in the CPV hierarchy. */
export const isCpvWithin = (code: string, ancestor: string): boolean => (code.split('-')[0] ?? '').startsWith(cpvPrefix(ancestor));
