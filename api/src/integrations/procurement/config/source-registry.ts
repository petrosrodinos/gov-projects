import { IntegrationMethods, SourceCode, SourceCodes } from '../interfaces/procurement-source.interface';

export interface CountryDefinition {
    code: string;
    name: string;
    currency: string;
}

export interface SystemDefinition {
    code: string;
    name: string;
    countryCode: string;
    website: string;
}

export interface SourceDefinition {
    code: SourceCode;
    name: string;
    description: string;
    systemCode: string;
    baseUrlEnv: string;
    defaultBaseUrl: string;
    method: string;
    /** Role in the pipeline. */
    role: 'discovery' | 'enrichment' | 'reference' | 'lookup';
    /** Cron (Europe/Athens) for scheduled sync; null = not scheduled. */
    schedule: string | null;
}

/** Registry of countries, procurement systems and sources. Add a country by extending these lists. */
export const COUNTRIES: CountryDefinition[] = [{ code: 'GR', name: 'Greece', currency: 'EUR' }];

export const SYSTEMS: SystemDefinition[] = [
    { code: 'GR_KIMDIS', name: 'ΚΗΜΔΗΣ — Central Electronic Registry of Public Contracts', countryCode: 'GR', website: 'https://cerpp.eprocurement.gov.gr/upgkimdis/unprotected/home.xhtml' },
    { code: 'GR_ESIDIS', name: 'ΕΣΗΔΗΣ — National e-Procurement System', countryCode: 'GR', website: 'https://www.eprocurement.gov.gr' },
    { code: 'GR_CERPP', name: 'ΚΗΜΔΗΣ Services (CPV, Consultations)', countryCode: 'GR', website: 'https://cerpp.eprocurement.gov.gr' },
];

export const SOURCES: SourceDefinition[] = [
    {
        code: SourceCodes.KIMDIS,
        name: 'KIMDIS Open Data API',
        description: 'Requests, notices, awards, contracts and payments — official open data API.',
        systemCode: 'GR_KIMDIS',
        baseUrlEnv: 'KIMDIS_BASE_URL',
        defaultBaseUrl: 'https://cerpp.eprocurement.gov.gr/khmdhs-opendata',
        method: IntegrationMethods.OPEN_DATA_API,
        role: 'discovery',
        schedule: '15 */3 * * *',
    },
    {
        code: SourceCodes.CONSULTATIONS,
        name: 'Preliminary Market Consultations',
        description: 'Public consultations before tenders are published.',
        systemCode: 'GR_CERPP',
        baseUrlEnv: 'CONSULTATIONS_BASE_URL',
        defaultBaseUrl: 'https://cerpp.eprocurement.gov.gr/deliberationWebApi',
        method: IntegrationMethods.JSON_ENDPOINT,
        role: 'discovery',
        schedule: '40 */6 * * *',
    },
    {
        code: SourceCodes.ESIDIS_SERVICES,
        name: 'ESIDIS — Procurement & Services',
        description: 'Active e-procurement procedures for supplies and services (enrichment by system number).',
        systemCode: 'GR_ESIDIS',
        baseUrlEnv: 'ESIDIS_SERVICES_BASE_URL',
        defaultBaseUrl: 'https://nepps-search.eprocurement.gov.gr/actSearch',
        method: IntegrationMethods.STRUCTURED_PAGE,
        role: 'enrichment',
        schedule: '30 */4 * * *',
    },
    {
        code: SourceCodes.ESIDIS_WORKS,
        name: 'ESIDIS — Public Works',
        description: 'Public works, studies and technical services procedures (enrichment by system number).',
        systemCode: 'GR_ESIDIS',
        baseUrlEnv: 'ESIDIS_WORKS_BASE_URL',
        defaultBaseUrl: 'https://pwgopendata.eprocurement.gov.gr/actSearchErgwn',
        method: IntegrationMethods.STRUCTURED_PAGE,
        role: 'enrichment',
        schedule: '50 */4 * * *',
    },
    {
        code: SourceCodes.CPV,
        name: 'CPV Service',
        description: 'Common Procurement Vocabulary reference data (EL/EN hierarchy).',
        systemCode: 'GR_CERPP',
        baseUrlEnv: 'CPV_BASE_URL',
        defaultBaseUrl: 'https://cerpp.eprocurement.gov.gr/CpvWebApi',
        method: IntegrationMethods.JSON_ENDPOINT,
        role: 'reference',
        schedule: '0 3 * * 0',
    },
    {
        code: SourceCodes.TECH_SPECS,
        name: 'Technical Specifications Repository',
        description: 'Unified technical specifications (lookup; row data requires interactive session).',
        systemCode: 'GR_ESIDIS',
        baseUrlEnv: 'TECH_SPECS_URL',
        defaultBaseUrl: 'https://nepps-search.eprocurement.gov.gr/techSpecs/faces/techSpecs_data.jspx',
        method: IntegrationMethods.BROWSER,
        role: 'lookup',
        schedule: null,
    },
];
