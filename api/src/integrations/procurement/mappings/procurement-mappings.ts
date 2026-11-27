import { ContractType, ProcedureType } from 'generated/prisma';
import { normalizeText } from '@/shared/utils/text/text.utils';

/**
 * Maps source vocabulary (Greek labels from KIMDIS/ESIDIS) to the generic platform enums.
 * Matching is on normalized text so accents/case variations don't break it.
 */
const PROCEDURE_RULES: [RegExp, ProcedureType][] = [
    [/απευθειασ|direct/, ProcedureType.DIRECT_AWARD],
    [/κλειστη|restricted/, ProcedureType.RESTRICTED],
    [/διαπραγματευσ|negotiat/, ProcedureType.NEGOTIATED],
    [/ανταγωνιστικοσ διαλογοσ|competitive dialogue/, ProcedureType.COMPETITIVE_DIALOGUE],
    [/συμπραξη καινοτομιασ|innovation/, ProcedureType.INNOVATION_PARTNERSHIP],
    [/ανοιχτη|ανοικτη|συνοπτικοσ|open/, ProcedureType.OPEN],
];

export const mapProcedureType = (raw: string | null | undefined): ProcedureType => {
    if (!raw) return ProcedureType.UNKNOWN;
    const value = normalizeText(raw);
    return PROCEDURE_RULES.find(([pattern]) => pattern.test(value))?.[1] ?? ProcedureType.OTHER;
};

const CONTRACT_RULES: [RegExp, ContractType][] = [
    [/μικτ|mixed/, ContractType.MIXED],
    [/προμηθει|suppl/, ContractType.SUPPLIES],
    [/μελετ|τεχνικεσ η λοιπεσ|επιστημονικ|stud/, ContractType.STUDIES],
    [/εργ|works/, ContractType.WORKS],
    [/υπηρεσι|servic/, ContractType.SERVICES],
];

export const mapContractType = (raw: string | null | undefined): ContractType => {
    if (!raw) return ContractType.UNKNOWN;
    const value = normalizeText(raw);
    return CONTRACT_RULES.find(([pattern]) => pattern.test(value))?.[1] ?? ContractType.OTHER;
};

/**
 * Indicative only: under ν.4412/2016 the ESPD (ΕΕΕΣ/ΤΕΥΔ) is used in competitive
 * procedures, not in direct awards. Returns null when it cannot be inferred.
 */
export const inferRequiresEspd = (procedure: ProcedureType, legalContext: string | null): boolean | null => {
    if (procedure === ProcedureType.DIRECT_AWARD) return false;
    if (procedure === ProcedureType.UNKNOWN || procedure === ProcedureType.OTHER) return null;
    if (legalContext && /4412|2014\/24|2014\/25/.test(legalContext)) return true;
    return null;
};

export const parseSourceDate = (value: unknown): Date | null => {
    if (!value || typeof value !== 'string') return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

/** Greek-formatted number ("64.000,00") → 64000 */
export const parseGreekNumber = (value: string | null | undefined): number | null => {
    if (!value) return null;
    const cleaned = value.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
};

/** "7/12/2026", "22-11-2026 18:16:51" → Date (Europe/Athens wall time approximated as local) */
export const parseGreekDate = (value: string | null | undefined): Date | null => {
    if (!value) return null;
    const match = value.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (!match) return null;
    const [, d, m, y, hh = '0', mm = '0', ss = '0'] = match;
    const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T${hh.padStart(2, '0')}:${mm}:${ss.padStart(2, '0')}`;
    const date = new Date(`${iso}+02:00`);
    return Number.isNaN(date.getTime()) ? null : date;
};

export const toNumber = (value: unknown): number | null => {
    if (value === null || value === undefined || value === '') return null;
    const n = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(n) ? n : null;
};
