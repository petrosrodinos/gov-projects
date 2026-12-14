import { Prisma } from 'generated/prisma';
import { savedSelect, withIsSaved } from '@/modules/saved-items/utils/saved-items.utils';
import { accessFlags } from './opportunity-access.utils';

/** Compact list projection with per-organization workspace state (tracking + best match). */
export const opportunityListSelect = (organizationId: string) =>
    ({
        id: true,
        title: true,
        status: true,
        stage: true,
        procedure_type: true,
        procedure_type_raw: true,
        contract_type: true,
        estimated_value: true,
        estimated_value_with_vat: true,
        award_value: true,
        currency: true,
        published_at: true,
        submission_deadline: true,
        region_code: true,
        city: true,
        cpv_codes: true,
        main_cpv: true,
        primary_source_code: true,
        reference_number: true,
        official_url: true,
        retrieved_at: true,
        authority: { select: { id: true, name: true, authority_type: true } },
        trackings: {
            where: { organization_id: organizationId },
            select: { workflow_status: true, bid_decision: true, assignee: { select: { id: true, full_name: true, email: true } } },
            take: 1,
        },
        ...savedSelect(organizationId),
        matches: {
            where: { organization_id: organizationId },
            orderBy: { score: 'desc' },
            take: 1,
            select: { id: true, score: true, risk_level: true, generated_by_ai: true, project: { select: { id: true, name: true, color: true } } },
        },
    }) satisfies Prisma.OpportunitySelect;

export type OpportunityListRow = Prisma.OpportunityGetPayload<{ select: ReturnType<typeof opportunityListSelect> }>;

/** Flattens tracking/match arrays into single objects for API consumers. */
export const toOpportunityListItem = (row: OpportunityListRow) => {
    const { trackings, matches, ...rest } = withIsSaved(row);
    return { ...rest, ...accessFlags(rest), tracking: trackings[0] ?? null, match: matches[0] ?? null };
};

export type OpportunityListItem = ReturnType<typeof toOpportunityListItem>;
