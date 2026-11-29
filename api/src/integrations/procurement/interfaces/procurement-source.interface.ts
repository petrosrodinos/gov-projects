import type { ContractType, ProcedureType, ProcurementStage, ProcurementStatus, ConsultationStatus, SourceHealth } from 'generated/prisma';

/** Source adapter keys. New sources/countries add a key + adapter; nothing else is hardcoded. */
export const SourceCodes = {
    KIMDIS: 'KIMDIS',
    ESIDIS_SERVICES: 'ESIDIS_SERVICES',
    ESIDIS_WORKS: 'ESIDIS_WORKS',
    CONSULTATIONS: 'CONSULTATIONS',
    CPV: 'CPV',
    TECH_SPECS: 'TECH_SPECS',
} as const;
export type SourceCode = (typeof SourceCodes)[keyof typeof SourceCodes];

export const KimdisDatasets = {
    NOTICE: 'notice',
    REQUEST: 'request',
    AUCTION: 'auction',
    CONTRACT: 'contract',
    PAYMENT: 'payment',
} as const;
export type KimdisDataset = (typeof KimdisDatasets)[keyof typeof KimdisDatasets];

export const IntegrationMethods = {
    OPEN_DATA_API: 'OPEN_DATA_API',
    JSON_ENDPOINT: 'JSON_ENDPOINT',
    RSS: 'RSS',
    STRUCTURED_PAGE: 'STRUCTURED_PAGE',
    BROWSER: 'BROWSER',
} as const;

// ── Normalized model ─────────────────────────────────────────────────────────

export interface NormalizedAuthority {
    externalKey: string | null;
    vatNumber: string | null;
    name: string;
    authorityType: string | null;
    activity: string | null;
    nutsCode: string | null;
    city: string | null;
    postalCode: string | null;
}

export interface NormalizedSupplier {
    vatNumber: string | null;
    name: string;
    nutsCode: string | null;
    countryCode: string;
}

export interface NormalizedDocument {
    name: string;
    sourceUrl: string;
    documentType: string;
    publishedAt: Date | null;
    mimeType?: string | null;
}

interface NormalizedBase {
    dataset: string;
    sourceRecordId: string;
    sourceUrl: string | null;
    officialUrl: string | null;
    title: string;
    publishedAt: Date | null;
    sourceUpdatedAt: Date | null;
    authority: NormalizedAuthority | null;
    cpvCodes: string[];
    nutsCode: string | null;
    relatedReferences: string[];
    documents: NormalizedDocument[];
    raw: unknown;
}

export interface NormalizedOpportunity extends NormalizedBase {
    kind: 'opportunity';
    description: string | null;
    status: ProcurementStatus;
    stage: ProcurementStage;
    procedureType: ProcedureType;
    procedureTypeRaw: string | null;
    contractType: ContractType;
    contractTypeRaw: string | null;
    noticeType: string | null;
    legalContext: string | null;
    awardCriteria: string | null;
    referenceNumber: string | null;
    procedureNumber: string | null;
    platform: string | null;
    estimatedValue: number | null;
    estimatedValueWithVat: number | null;
    currency: string;
    submissionDeadline: Date | null;
    cancelledAt: Date | null;
    city: string | null;
    durationValue: number | null;
    durationUnit: string | null;
    requiresEspd: boolean | null;
}

export interface NormalizedAward extends NormalizedBase {
    kind: 'award';
    procedureType: ProcedureType;
    contractType: ContractType;
    awardValue: number | null;
    awardValueWithVat: number | null;
    budget: number | null;
    awardDate: Date | null;
    cancelled: boolean;
    documentUrl: string | null;
    suppliers: NormalizedSupplier[];
}

export interface NormalizedContract extends NormalizedBase {
    kind: 'contract';
    procedureType: ProcedureType;
    contractType: ContractType;
    contractNumber: string | null;
    contractValue: number | null;
    contractValueWithVat: number | null;
    estimatedValue: number | null;
    signedDate: Date | null;
    startDate: Date | null;
    endDate: Date | null;
    bidsSubmitted: number | null;
    cancelled: boolean;
    noticeReference: string | null;
    suppliers: NormalizedSupplier[];
}

export interface NormalizedPayment extends NormalizedBase {
    kind: 'payment';
    amount: number | null;
    amountWithVat: number | null;
    paymentDate: Date | null;
    cancelled: boolean;
    contractReference: string | null;
    awardReference: string | null;
    supplier: NormalizedSupplier | null;
}

export interface NormalizedConsultation extends NormalizedBase {
    kind: 'consultation';
    referenceNumber: string | null;
    description: string | null;
    status: ConsultationStatus;
    authorityName: string | null;
    commentDeadline: Date | null;
    estimatedValue: number | null;
    consultationType: string | null;
}

export type NormalizedRecord = NormalizedOpportunity | NormalizedAward | NormalizedContract | NormalizedPayment | NormalizedConsultation;

/** Fields an enrichment source (e.g. ESIDIS detail page) can contribute to a canonical record. */
export interface OpportunityEnrichment {
    sourceRecordId: string;
    officialUrl: string;
    title: string | null;
    authorityName: string | null;
    cpvCodes: string[];
    estimatedValue: number | null;
    estimatedValueWithVat: number | null;
    publishedAt: Date | null;
    submissionDeadline: Date | null;
    awardValue: number | null;
    fields: Record<string, string>;
}

export interface NormalizedCpv {
    code: string;
    digits: string;
    parentCode: string | null;
    level: number;
    descriptionEl: string;
    descriptionEn: string | null;
    category: string | null;
}

// ── Adapter contract ─────────────────────────────────────────────────────────

export interface SyncCheckpointState {
    lastSuccessfulSync: Date | null;
    lastSourceDate: Date | null;
    lastPage: number | null;
    sourceCursor: Record<string, unknown> | null;
}

export interface SourceBatch {
    dataset: string;
    records: NormalizedRecord[];
    /** Checkpoint to persist after the batch is stored (enables resumable incremental sync). */
    checkpoint: Partial<SyncCheckpointState>;
    fetched: number;
}

export interface SyncContext {
    backfillDays: number;
    maxPages: number;
    /** Inclusive upper bound for date-windowed discovery (manual backfills); defaults to today. */
    dateTo?: Date;
    signal?: AbortSignal;
}

export interface SourcePage<T> {
    items: T[];
    page: number;
    totalPages: number | null;
    totalItems: number | null;
}

export interface HealthCheckResult {
    health: SourceHealth;
    responseMs: number | null;
    message: string | null;
}

export interface SourceDiscovery {
    code: SourceCode;
    name: string;
    method: string;
    baseUrl: string;
    datasets: string[];
    endpoints: { method: string; path: string; description: string }[];
    pagination: string;
    rateLimit: string;
    notes: string[];
}

/** Interface every procurement source adapter implements (spec §47). */
export interface ProcurementSourceAdapter {
    readonly code: SourceCode;
    readonly datasets: string[];
    discover(): SourceDiscovery;
    authenticate(): Promise<void>;
    search(dataset: string, params: Record<string, unknown>, page: number): Promise<SourcePage<unknown>>;
    getDetails(sourceRecordId: string, dataset?: string): Promise<unknown | null>;
    getDocuments(raw: unknown, dataset?: string): NormalizedDocument[];
    getUpdates(dataset: string, checkpoint: SyncCheckpointState, context: SyncContext): AsyncGenerator<SourceBatch>;
    normalize(dataset: string, raw: unknown): NormalizedRecord | null;
    healthCheck(): Promise<HealthCheckResult>;
}

/** Adapters that enrich existing canonical records instead of discovering new ones. */
export interface EnrichmentSourceAdapter {
    readonly code: SourceCode;
    enrich(procedureNumber: string): Promise<OpportunityEnrichment | null>;
    healthCheck(): Promise<HealthCheckResult>;
    discover(): SourceDiscovery;
}
