import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateProjectDto, ProjectFilterInputDto } from './create-project.dto';

export class UpdateProjectDto extends PartialType(OmitType(CreateProjectDto, ['filter', 'notifications'] as const)) {}

export class UpdateProjectFilterDto extends PartialType(ProjectFilterInputDto) {}
