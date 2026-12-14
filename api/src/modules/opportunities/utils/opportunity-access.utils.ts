import { Prisma, ProcedureType } from 'generated/prisma';
import { esidisSourceForPlatform } from '@/integrations/procurement/adapters/esidis/esidis.adapter';
import { INVITATION_ONLY_RAW_FRAGMENTS, isInvitationOnly } from '@/integrations/procurement/mappings/procurement-mappings';
import { SourceCodes } from '@/integrations/procurement/interfaces/procurement-source.interface';

/**
 * Excludes invitation-only procedures (negotiated without prior publication), which stay
 * ACTIVE until their deadline but cannot be bid on by anyone who was not invited.
 */
export const openCompetitionWhere: Prisma.OpportunityWhereInput = {
    OR: [
        { procedure_type: { not: ProcedureType.NEGOTIATED } },
        { procedure_type_raw: null },
        { AND: INVITATION_ONLY_RAW_FRAGMENTS.map((fragment) => ({ NOT: { procedure_type_raw: { contains: fragment, mode: 'insensitive' as const } } })) },
    ],
};

const ESIDIS_SUBMISSION_URLS = {
    [SourceCodes.ESIDIS_SERVICES]: 'https://nepps.eprocurement.gov.gr/',
    [SourceCodes.ESIDIS_WORKS]: 'https://publicworks.eprocurement.gov.gr/',
} as const;

const ESIDIS_PUBLIC_URLS = {
    [SourceCodes.ESIDIS_SERVICES]: 'https://nepps-search.eprocurement.gov.gr/actSearch/resources/search/',
    [SourceCodes.ESIDIS_WORKS]: 'https://pwgopendata.eprocurement.gov.gr/actSearchErgwn/resources/search/',
} as const;

/**
 * Where a supplier submits this tender. `system_number` is the ΕΣΗΔΗΣ Α/Α they search for after logging in.
 * Without a recognised platform but with a system number, ΕΣΗΔΗΣ Supplies & Services is assumed (the common case).
 */
export const esidisSubmission = (o: { procedure_number: string | null; platform: string | null }) => {
    const systemNumber = o.procedure_number && /^\d{3,10}$/.test(o.procedure_number) ? o.procedure_number : null;
    const source = esidisSourceForPlatform(o.platform) ?? (systemNumber ? SourceCodes.ESIDIS_SERVICES : null);
    if (!source || !(source in ESIDIS_SUBMISSION_URLS)) return null;
    const key = source as keyof typeof ESIDIS_SUBMISSION_URLS;
    return {
        system: key === SourceCodes.ESIDIS_WORKS ? ('ESIDIS_WORKS' as const) : ('ESIDIS_SERVICES' as const),
        system_number: systemNumber,
        submission_url: ESIDIS_SUBMISSION_URLS[key],
        public_url: systemNumber ? `${ESIDIS_PUBLIC_URLS[key]}${encodeURIComponent(systemNumber)}` : null,
    };
};

export const accessFlags = (o: { procedure_type: ProcedureType | string; procedure_type_raw?: string | null }) => ({
    invitation_only: isInvitationOnly(o.procedure_type, o.procedure_type_raw),
});
