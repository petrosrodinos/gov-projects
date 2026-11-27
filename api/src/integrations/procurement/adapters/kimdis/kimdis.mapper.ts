import { ProcurementStage, ProcurementStatus } from 'generated/prisma';
import {
    KimdisDatasets,
    NormalizedAuthority,
    NormalizedAward,
    NormalizedContract,
    NormalizedDocument,
    NormalizedOpportunity,
    NormalizedPayment,
    NormalizedSupplier,
} from '../../interfaces/procurement-source.interface';
import { inferRequiresEspd, mapContractType, mapProcedureType, parseSourceDate, toNumber } from '../../mappings/procurement-mappings';

type KeyValue = { key?: string | null; value?: string | null } | null | undefined;
type Raw = Record<string, any>;

const kv = (v: KeyValue): string | null => v?.value?.trim() || null;
const key = (v: KeyValue): string | null => v?.key?.trim() || null;

/** Official PDF of a KIMDIS act (documented Open Data endpoint) — used as provenance link. */
export const kimdisActUrl = (baseUrl: string, dataset: string, referenceNumber: string) =>
    `${baseUrl}/${dataset}/attachment/${encodeURIComponent(referenceNumber)}`;

const collectCpvs = (raw: Raw): string[] => {
    const lines: Raw[] = raw.objectDetails ?? raw.objectDetailsList ?? [];
    const codes = lines.flatMap((line) => (line.cpvs ?? []).map((c: KeyValue) => key(c))).filter(Boolean) as string[];
    return Array.from(new Set(codes));
};

const lineDescriptions = (raw: Raw): string | null => {
    const lines: Raw[] = raw.objectDetails ?? raw.objectDetailsList ?? [];
    const parts = Array.from(new Set(lines.map((l) => l.shortDescription?.trim()).filter(Boolean)));
    return parts.length ? parts.join('\n') : null;
};

const mapAuthority = (raw: Raw): NormalizedAuthority | null => {
    const name = kv(raw.organization);
    if (!name) return null;
    const authorityType = kv(raw.classificationOfPublicLawOrganization) ?? kv(raw.typeOfContractingAuthority) ?? kv(raw.contractingAuthorities?.[0]?.contractingAuthority);
    return {
        externalKey: key(raw.organization),
        vatNumber: raw.organizationVatNumber ?? raw.greekOrganizationVatNumber ?? null,
        name,
        authorityType,
        activity: kv(raw.contractingAuthorityActivity),
        nutsCode: key(raw.nutsCode),
        city: raw.nutsCity ?? null,
        postalCode: raw.nutsPostalCode ?? null,
    };
};

const mapSuppliers = (members: Raw[] | null | undefined): NormalizedSupplier[] =>
    (members ?? [])
        .filter((m) => m?.name)
        .map((m) => ({
            vatNumber: (m.vatNumber ?? m.greekVatNumber ?? null)?.toString().trim() || null,
            name: m.name.trim(),
            nutsCode: key(m.nutsCode),
            countryCode: key(m.country) ?? key(m.installationCountry) ?? 'GR',
        }));

const attachmentDoc = (dataset: string, referenceNumber: string, baseUrl: string, name: string, documentType: string, publishedAt: Date | null): NormalizedDocument => ({
    name,
    sourceUrl: kimdisActUrl(baseUrl, dataset, referenceNumber),
    documentType,
    publishedAt,
    mimeType: 'application/pdf',
});

const diavgeiaDoc = (raw: Raw, documentType: string, publishedAt: Date | null): NormalizedDocument[] =>
    raw.documentLink ? [{ name: `Diavgeia ${raw.ada ?? ''}`.trim(), sourceUrl: raw.documentLink, documentType, publishedAt, mimeType: 'application/pdf' }] : [];

const refs = (...values: unknown[]): string[] => {
    const out = new Set<string>();
    const add = (v: unknown) => {
        if (!v) return;
        if (Array.isArray(v)) return v.forEach(add);
        if (typeof v === 'object') return Object.values(v as Raw).forEach(add);
        const s = String(v).trim();
        if (/^\d{2}(REQ|PROC|AWRD|SYMV|PAY)\d{9}$/.test(s)) out.add(s);
    };
    values.forEach(add);
    return Array.from(out);
};

const noticeStatus = (raw: Raw, now: Date): ProcurementStatus => {
    if (raw.cancelled) return ProcurementStatus.CANCELLED;
    const deadline = parseSourceDate(raw.finalSubmissionDate);
    if (!deadline) return ProcurementStatus.UNKNOWN;
    return deadline > now ? ProcurementStatus.ACTIVE : ProcurementStatus.CLOSED;
};

export const mapNotice = (raw: Raw, baseUrl: string, now = new Date()): NormalizedOpportunity => {
    const procedureRaw = kv(raw.typeOfProcedure);
    const procedureType = mapProcedureType(procedureRaw);
    const legalContext = kv(raw.legalContext);
    const publishedAt = parseSourceDate(raw.publishedDate) ?? parseSourceDate(raw.signedDate) ?? parseSourceDate(raw.submissionDate);
    const systemNumber = (raw.systemicNumbers ?? []).map((s: Raw) => String(s.systemicNumber ?? '').trim()).find((s: string) => s && s !== '0') ?? null;

    return {
        kind: 'opportunity',
        dataset: KimdisDatasets.NOTICE,
        sourceRecordId: raw.referenceNumber,
        sourceUrl: kimdisActUrl(baseUrl, 'notice', raw.referenceNumber),
        officialUrl: raw.biddingWebsite || kimdisActUrl(baseUrl, 'notice', raw.referenceNumber),
        title: raw.title?.trim() || raw.referenceNumber,
        description: lineDescriptions(raw),
        status: noticeStatus(raw, now),
        stage: ProcurementStage.TENDER,
        procedureType,
        procedureTypeRaw: procedureRaw,
        contractType: mapContractType(kv(raw.contractType)),
        contractTypeRaw: kv(raw.contractType),
        noticeType: kv(raw.noticeType),
        legalContext,
        awardCriteria: kv(raw.criteriaCode),
        referenceNumber: raw.referenceNumber,
        procedureNumber: systemNumber,
        platform: kv(raw.digitalPlatform),
        estimatedValue: toNumber(raw.totalCostWithoutVAT) ?? toNumber(raw.budget),
        estimatedValueWithVat: toNumber(raw.totalCostWithVAT),
        currency: key(raw.objectDetails?.[0]?.currency) ?? 'EUR',
        publishedAt,
        submissionDeadline: parseSourceDate(raw.finalSubmissionDate),
        cancelledAt: parseSourceDate(raw.cancellationDate),
        sourceUpdatedAt: parseSourceDate(raw.lastUpdateDate) ?? parseSourceDate(raw.submissionDate),
        authority: mapAuthority(raw),
        cpvCodes: collectCpvs(raw),
        nutsCode: key(raw.nutsCode),
        city: raw.nutsCity ?? null,
        durationValue: toNumber(raw.contractDuration),
        durationUnit: kv(raw.contractDurationUnitOfMeasure),
        requiresEspd: inferRequiresEspd(procedureType, legalContext),
        relatedReferences: refs(raw.approvedRequests?.map((r: Raw) => r.code), raw.relatedNoticeADAM, raw.amendedNoticeADAM, raw.frameworkAgreementNoticeADAM),
        documents: [attachmentDoc('notice', raw.referenceNumber, baseUrl, `Notice ${raw.referenceNumber}`, 'NOTICE', publishedAt)],
        raw,
    };
};

export const mapRequest = (raw: Raw, baseUrl: string): NormalizedOpportunity => {
    const contractTypeRaw = kv(raw.contractTypes?.[0]?.contractType);
    const publishedAt = parseSourceDate(raw.signedDate) ?? parseSourceDate(raw.submissionDate);
    return {
        kind: 'opportunity',
        dataset: KimdisDatasets.REQUEST,
        sourceRecordId: raw.referenceNumber,
        sourceUrl: kimdisActUrl(baseUrl, 'request', raw.referenceNumber),
        officialUrl: kimdisActUrl(baseUrl, 'request', raw.referenceNumber),
        title: raw.title?.trim() || raw.referenceNumber,
        description: lineDescriptions(raw),
        status: raw.cancelled ? ProcurementStatus.CANCELLED : ProcurementStatus.UPCOMING,
        stage: ProcurementStage.REQUEST,
        procedureType: mapProcedureType(kv(raw.procedureType)),
        procedureTypeRaw: kv(raw.procedureType),
        contractType: mapContractType(contractTypeRaw),
        contractTypeRaw,
        noticeType: raw.approved ? 'Εγκεκριμένο αίτημα' : 'Πρωτογενές αίτημα',
        legalContext: null,
        awardCriteria: null,
        referenceNumber: raw.referenceNumber,
        procedureNumber: null,
        platform: null,
        estimatedValue: toNumber(raw.totalCostWithoutVAT) ?? toNumber(raw.budget),
        estimatedValueWithVat: toNumber(raw.totalCostWithVAT),
        currency: 'EUR',
        publishedAt,
        submissionDeadline: null,
        cancelledAt: parseSourceDate(raw.cancellationDate),
        sourceUpdatedAt: parseSourceDate(raw.lastUpdateDate) ?? parseSourceDate(raw.submissionDate),
        authority: mapAuthority(raw),
        cpvCodes: collectCpvs(raw),
        nutsCode: key(raw.nutsCode),
        city: null,
        durationValue: null,
        durationUnit: null,
        requiresEspd: null,
        relatedReferences: refs(raw.previousRequestReferenceNumber, raw.approvalRefNo, raw.noticeRefNo, raw.contractRefNo, raw.auctionRefNo, raw.paymentRefNo),
        documents: [attachmentDoc('request', raw.referenceNumber, baseUrl, `Request ${raw.referenceNumber}`, 'REQUEST', publishedAt)],
        raw,
    };
};

export const mapAuction = (raw: Raw, baseUrl: string): NormalizedAward => {
    const awardDate = parseSourceDate(raw.signedDate) ?? parseSourceDate(raw.submissionDate);
    return {
        kind: 'award',
        dataset: KimdisDatasets.AUCTION,
        sourceRecordId: raw.referenceNumber,
        sourceUrl: kimdisActUrl(baseUrl, 'auction', raw.referenceNumber),
        officialUrl: raw.diavgeiaLink ?? kimdisActUrl(baseUrl, 'auction', raw.referenceNumber),
        title: raw.title?.trim() || raw.referenceNumber,
        publishedAt: awardDate,
        sourceUpdatedAt: parseSourceDate(raw.lastUpdateDate) ?? parseSourceDate(raw.submissionDate),
        authority: mapAuthority(raw),
        cpvCodes: collectCpvs(raw),
        nutsCode: key(raw.nutsCode),
        relatedReferences: refs(raw.amendedAuctionADAM, raw.requestRefNo, raw.noticeRefNo, raw.approvedRequests?.map((r: Raw) => r.code), raw.relatedNoticeADAM),
        documents: [attachmentDoc('auction', raw.referenceNumber, baseUrl, `Award ${raw.referenceNumber}`, 'AWARD_DECISION', awardDate), ...diavgeiaDoc(raw, 'AWARD_DECISION', awardDate)],
        procedureType: mapProcedureType(kv(raw.procedureType)),
        contractType: mapContractType(kv(raw.contractType)),
        awardValue: toNumber(raw.totalCostWithoutVAT) ?? toNumber(raw.auctionAmount),
        awardValueWithVat: toNumber(raw.totalCostWithVAT),
        budget: toNumber(raw.budget),
        awardDate,
        cancelled: !!raw.cancelled,
        documentUrl: raw.documentLink ?? null,
        suppliers: mapSuppliers(raw.contractingDataDetails?.contractingMembersDataList),
        raw,
    };
};

export const mapContract = (raw: Raw, baseUrl: string): NormalizedContract => {
    const signedDate = parseSourceDate(raw.contractSignedDate) ?? parseSourceDate(raw.submissionDate);
    return {
        kind: 'contract',
        dataset: KimdisDatasets.CONTRACT,
        sourceRecordId: raw.referenceNumber,
        sourceUrl: kimdisActUrl(baseUrl, 'contract', raw.referenceNumber),
        officialUrl: kimdisActUrl(baseUrl, 'contract', raw.referenceNumber),
        title: raw.title?.trim() || raw.referenceNumber,
        publishedAt: signedDate,
        sourceUpdatedAt: parseSourceDate(raw.lastUpdateDate) ?? parseSourceDate(raw.submissionDate),
        authority: mapAuthority(raw),
        cpvCodes: collectCpvs(raw),
        nutsCode: key(raw.nutsCode) ?? key(raw.nutsCodes?.[0]?.nutsCode),
        relatedReferences: refs(raw.noticeReferenceNumber, raw.prevReferenceNo, raw.contractRelatedADA, raw.approvedRequestsList),
        documents: [attachmentDoc('contract', raw.referenceNumber, baseUrl, `Contract ${raw.referenceNumber}`, 'CONTRACT', signedDate)],
        procedureType: mapProcedureType(kv(raw.procedureType)),
        contractType: mapContractType(kv(raw.contractType)),
        contractNumber: raw.contractNumber ?? null,
        contractValue: toNumber(raw.totalCostWithoutVAT) ?? toNumber(raw.contractBudget),
        contractValueWithVat: toNumber(raw.totalCostWithVAT),
        estimatedValue: toNumber(raw.budget),
        signedDate,
        startDate: parseSourceDate(raw.startDate),
        endDate: parseSourceDate(raw.endDate),
        bidsSubmitted: toNumber(raw.bidsSubmitted),
        cancelled: !!raw.cancelled,
        noticeReference: raw.noticeReferenceNumber ?? null,
        suppliers: mapSuppliers(raw.contractingDataDetails?.contractingMembersDataList),
        raw,
    };
};

export const mapPayment = (raw: Raw, baseUrl: string): NormalizedPayment => {
    const paymentDate = parseSourceDate(raw.signedDate) ?? parseSourceDate(raw.submissionDate);
    const line: Raw | undefined = (raw.objectDetails ?? [])[0];
    return {
        kind: 'payment',
        dataset: KimdisDatasets.PAYMENT,
        sourceRecordId: raw.referenceNumber,
        sourceUrl: kimdisActUrl(baseUrl, 'payment', raw.referenceNumber),
        officialUrl: raw.diavgeiaLink ?? kimdisActUrl(baseUrl, 'payment', raw.referenceNumber),
        title: raw.title?.trim() || raw.referenceNumber,
        publishedAt: paymentDate,
        sourceUpdatedAt: parseSourceDate(raw.lastUpdateDate) ?? parseSourceDate(raw.submissionDate),
        authority: mapAuthority(raw),
        cpvCodes: collectCpvs(raw),
        nutsCode: key(raw.nutsCode),
        relatedReferences: refs(raw.auctionRefNo, raw.contractRefNo, raw.requestRefNo, raw.auctionReferenceNumber),
        documents: [attachmentDoc('payment', raw.referenceNumber, baseUrl, `Payment ${raw.referenceNumber}`, 'PAYMENT', paymentDate)],
        amount: toNumber(raw.totalCostWithoutVAT),
        amountWithVat: toNumber(raw.totalCostWithVAT),
        paymentDate,
        cancelled: !!raw.cancelled,
        contractReference: raw.contractRefNo ?? null,
        awardReference: raw.auctionRefNo ?? raw.auctionReferenceNumber ?? null,
        supplier: line?.name
            ? { vatNumber: line.vatNo?.toString().trim() || null, name: line.name.trim(), nutsCode: null, countryCode: key(line.country) ?? 'GR' }
            : null,
        raw,
    };
};
