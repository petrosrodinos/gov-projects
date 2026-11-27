import { Injectable } from '@nestjs/common';
import { Prisma, ProcedureType, ProcurementStage } from 'generated/prisma';
import { PrismaService } from '@/core/databases/prisma/prisma.service';
import { normalizeText, tokenSimilarity } from '@/shared/utils/text/text.utils';
import { toRegionCode } from '@/shared/config/geography/nuts-regions';
import { NormalizedAuthority, NormalizedSupplier } from '@/integrations/procurement/interfaces/procurement-source.interface';

export interface OpportunityCandidate {
    id: string;
    authority_id: string | null;
    normalized_title: string;
    cpv_codes: string[];
    published_at: Date | null;
    reference_number: string | null;
    related_references: string[];
    procedure_number: string | null;
    stage: ProcurementStage;
}

const DAY_MS = 86_400_000;

/**
 * Canonical entity matching (spec §30): authorities, suppliers and procurements that
 * appear in several sources/stages are resolved to one canonical record using source
 * ids, reference numbers, procedure numbers, authority, title similarity, CPV and dates.
 */
@Injectable()
export class EntityResolutionService {
    constructor(private readonly prisma: PrismaService) {}

    /** Resolves (creating when needed) authorities for a batch; returns map keyed by authorityKey(). */
    async resolveAuthorities(authorities: (NormalizedAuthority | null)[], countryCode = 'GR'): Promise<Map<string, string>> {
        const unique = new Map<string, NormalizedAuthority>();
        authorities.forEach((a) => a && unique.set(this.authorityKey(a), a));
        const result = new Map<string, string>();
        if (!unique.size) return result;

        const withKey = [...unique.values()].filter((a) => a.externalKey);
        const withoutKey = [...unique.values()].filter((a) => !a.externalKey);

        if (withKey.length) {
            await this.prisma.authority.createMany({
                data: withKey.map((a) => this.authorityData(a, countryCode)),
                skipDuplicates: true,
            });
            const rows = await this.prisma.authority.findMany({
                where: { country_code: countryCode, external_key: { in: withKey.map((a) => a.externalKey!) } },
                select: { id: true, external_key: true, nuts_code: true, authority_type: true },
            });
            const byKey = new Map(rows.map((r) => [r.external_key, r]));
            for (const a of withKey) {
                const row = byKey.get(a.externalKey);
                if (!row) continue;
                result.set(this.authorityKey(a), row.id);
                // Backfill attributes the first source didn't provide.
                if ((!row.nuts_code && a.nutsCode) || (!row.authority_type && a.authorityType)) {
                    await this.prisma.authority.update({
                        where: { id: row.id },
                        data: {
                            nuts_code: row.nuts_code ?? a.nutsCode,
                            region_code: toRegionCode(row.nuts_code ?? a.nutsCode),
                            authority_type: row.authority_type ?? a.authorityType,
                        },
                    });
                }
            }
        }

        for (const a of withoutKey) {
            const normalized = normalizeText(a.name);
            const existing = await this.prisma.authority.findFirst({ where: { country_code: countryCode, normalized_name: normalized }, select: { id: true } });
            const id = existing?.id ?? (await this.prisma.authority.create({ data: this.authorityData(a, countryCode), select: { id: true } })).id;
            result.set(this.authorityKey(a), id);
        }

        return result;
    }

    private authorityData(a: NormalizedAuthority, countryCode: string) {
        return {
            country_code: countryCode,
            external_key: a.externalKey,
            vat_number: a.vatNumber,
            name: a.name,
            normalized_name: normalizeText(a.name),
            authority_type: a.authorityType,
            activity: a.activity,
            nuts_code: a.nutsCode,
            region_code: toRegionCode(a.nutsCode),
            city: a.city,
            postal_code: a.postalCode,
        };
    }

    authorityKey(a: NormalizedAuthority): string {
        return a.externalKey ? `k:${a.externalKey}` : `n:${normalizeText(a.name)}`;
    }

    /** Resolves suppliers by VAT number (or normalized name when VAT is missing). */
    async resolveSuppliers(suppliers: NormalizedSupplier[]): Promise<Map<string, string>> {
        const unique = new Map<string, NormalizedSupplier>();
        suppliers.forEach((s) => unique.set(this.supplierKey(s), s));
        const result = new Map<string, string>();
        if (!unique.size) return result;

        const withVat = [...unique.values()].filter((s) => s.vatNumber);
        if (withVat.length) {
            await this.prisma.supplier.createMany({
                data: withVat.map((s) => ({ country_code: s.countryCode || 'GR', vat_number: s.vatNumber, name: s.name, normalized_name: normalizeText(s.name), nuts_code: s.nutsCode })),
                skipDuplicates: true,
            });
            const rows = await this.prisma.supplier.findMany({ where: { vat_number: { in: withVat.map((s) => s.vatNumber!) } }, select: { id: true, vat_number: true, country_code: true } });
            const byVat = new Map(rows.map((r) => [`${r.country_code}:${r.vat_number}`, r.id]));
            withVat.forEach((s) => {
                const id = byVat.get(`${s.countryCode || 'GR'}:${s.vatNumber}`);
                if (id) result.set(this.supplierKey(s), id);
            });
        }

        for (const s of [...unique.values()].filter((x) => !x.vatNumber)) {
            const normalized = normalizeText(s.name);
            const existing = await this.prisma.supplier.findFirst({ where: { normalized_name: normalized, vat_number: null }, select: { id: true } });
            const id = existing?.id ?? (await this.prisma.supplier.create({ data: { country_code: s.countryCode || 'GR', name: s.name, normalized_name: normalized, nuts_code: s.nutsCode }, select: { id: true } })).id;
            result.set(this.supplierKey(s), id);
        }
        return result;
    }

    supplierKey(s: NormalizedSupplier): string {
        return s.vatNumber ? `v:${s.countryCode || 'GR'}:${s.vatNumber}` : `n:${normalizeText(s.name)}`;
    }

    /** Loads opportunities referenced by any of the given ADAM codes. */
    async findByReferences(references: string[]): Promise<OpportunityCandidate[]> {
        if (!references.length) return [];
        return this.prisma.opportunity.findMany({
            where: { OR: [{ reference_number: { in: references } }, { related_references: { hasSome: references } }] },
            select: this.candidateSelect,
        });
    }

    /** Recent tender-stage opportunities of the given authorities, for fuzzy matching. */
    async loadAuthorityCandidates(authorityIds: string[], since: Date): Promise<OpportunityCandidate[]> {
        if (!authorityIds.length) return [];
        return this.prisma.opportunity.findMany({
            where: { authority_id: { in: authorityIds }, stage: { in: [ProcurementStage.TENDER, ProcurementStage.REQUEST] }, published_at: { gte: since } },
            select: this.candidateSelect,
            orderBy: { published_at: 'desc' },
            take: 3000,
        });
    }

    readonly candidateSelect = {
        id: true,
        authority_id: true,
        normalized_title: true,
        cpv_codes: true,
        published_at: true,
        reference_number: true,
        related_references: true,
        procedure_number: true,
        stage: true,
    } satisfies Prisma.OpportunitySelect;

    /** Exact reference match first (strongest identifier). */
    matchByReference(candidates: OpportunityCandidate[], references: string[]): OpportunityCandidate | null {
        if (!references.length) return null;
        const set = new Set(references);
        return candidates.find((c) => (c.reference_number && set.has(c.reference_number)) || c.related_references.some((r) => set.has(r))) ?? null;
    }

    /**
     * Fuzzy canonical match for records lacking explicit references: same authority,
     * overlapping CPV (or no CPV info), strong title similarity and a plausible date order.
     */
    fuzzyMatch(
        candidates: OpportunityCandidate[],
        record: { authorityId: string | null; title: string; cpvCodes: string[]; date: Date | null; procedureType?: ProcedureType },
        threshold = 0.55,
    ): OpportunityCandidate | null {
        if (!record.authorityId || record.procedureType === ProcedureType.DIRECT_AWARD) return null;
        const title = normalizeText(record.title);
        let best: { c: OpportunityCandidate; score: number } | null = null;

        for (const c of candidates) {
            if (c.authority_id !== record.authorityId) continue;
            if (record.date && c.published_at && (c.published_at.getTime() > record.date.getTime() + 7 * DAY_MS || record.date.getTime() - c.published_at.getTime() > 730 * DAY_MS)) continue;
            const cpvOverlap = !record.cpvCodes.length || !c.cpv_codes.length || record.cpvCodes.some((code) => c.cpv_codes.some((cc) => cc.slice(0, 5) === code.slice(0, 5)));
            if (!cpvOverlap) continue;
            const score = tokenSimilarity(title, c.normalized_title);
            if (score >= threshold && (!best || score > best.score)) best = { c, score };
        }
        return best?.c ?? null;
    }
}
