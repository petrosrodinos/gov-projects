import { Global, Module } from '@nestjs/common';
import { FilterBuilderService } from './filter-builder.service';

@Global()
@Module({
    providers: [FilterBuilderService],
    exports: [FilterBuilderService],
})
export class FiltersModule {}
