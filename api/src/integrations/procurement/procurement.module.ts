import { Module } from '@nestjs/common';
import { SourceHttpClient } from './http/source-http.client';
import { KimdisAdapter } from './adapters/kimdis/kimdis.adapter';
import { EsidisServicesAdapter, EsidisWorksAdapter } from './adapters/esidis/esidis.adapter';
import { ConsultationsAdapter } from './adapters/consultations/consultations.adapter';
import { CpvAdapter } from './adapters/cpv/cpv.adapter';
import { TechSpecsAdapter } from './adapters/tech-specs/tech-specs.adapter';

const ADAPTERS = [KimdisAdapter, EsidisServicesAdapter, EsidisWorksAdapter, ConsultationsAdapter, CpvAdapter, TechSpecsAdapter];

/** Government procurement source adapters. All external calls run server-side through SourceHttpClient. */
@Module({
    providers: [SourceHttpClient, ...ADAPTERS],
    exports: [SourceHttpClient, ...ADAPTERS],
})
export class ProcurementIntegrationModule {}
