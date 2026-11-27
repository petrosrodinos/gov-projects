import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsNumber, IsOptional, IsString, IsUrl, Length, MaxLength, Min, ValidateNested } from 'class-validator';

export class PreviousProjectDto {
    @ApiProperty({ example: 'CRM for Municipality of Heraklion' })
    @IsString()
    @MaxLength(300)
    title: string;

    @ApiProperty({ required: false, example: 'Municipality of Heraklion' })
    @IsOptional()
    @IsString()
    @MaxLength(200)
    client?: string;

    @ApiProperty({ required: false, example: 85000 })
    @IsOptional()
    @IsNumber()
    value?: number;

    @ApiProperty({ required: false, example: 2024 })
    @IsOptional()
    @IsInt()
    year?: number;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    description?: string;
}

const stringList = () => [IsOptional(), IsArray(), ArrayMaxSize(100), IsString({ each: true }), MaxLength(200, { each: true })];
const apply = (decorators: PropertyDecorator[]): PropertyDecorator => (target, key) => decorators.forEach((d) => d(target, key));

export class CreateOrganizationDto {
    @ApiProperty({ example: 'Acme Engineering S.A.' })
    @IsString()
    @Length(2, 120)
    name: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(4000)
    description?: string;

    @ApiProperty({ required: false, example: 'GR' })
    @IsOptional()
    @IsString()
    @Length(2, 2)
    country_code?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(30)
    vat_number?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsUrl({ require_protocol: false })
    website?: string;

    @ApiProperty({ required: false, type: [String] })
    @apply(stringList())
    industries?: string[];

    @ApiProperty({ required: false, type: [String] })
    @apply(stringList())
    services?: string[];

    @ApiProperty({ required: false, type: [String] })
    @apply(stringList())
    products?: string[];

    @ApiProperty({ required: false, type: [String], description: 'NUTS-2 region codes or free text' })
    @apply(stringList())
    geographic_coverage?: string[];

    @ApiProperty({ required: false, type: [String], example: ['72000000-5'] })
    @apply(stringList())
    cpv_codes?: string[];

    @ApiProperty({ required: false, type: [String] })
    @apply(stringList())
    keywords?: string[];

    @ApiProperty({ required: false, type: [String] })
    @apply(stringList())
    capabilities?: string[];

    @ApiProperty({ required: false, type: [String], example: ['ISO 9001', 'ISO 27001'] })
    @apply(stringList())
    certifications?: string[];

    @ApiProperty({ required: false, type: [PreviousProjectDto] })
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(50)
    @ValidateNested({ each: true })
    @Type(() => PreviousProjectDto)
    previous_projects?: PreviousProjectDto[];

    @ApiProperty({ required: false })
    @IsOptional()
    @IsInt()
    @Min(0)
    employees_count?: number;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(4000)
    team_description?: string;

    @ApiProperty({ required: false, description: 'Optional, only if the user chooses to provide it' })
    @IsOptional()
    @IsNumber()
    @Min(0)
    annual_turnover?: number;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    @MaxLength(6000)
    relevant_experience?: string;
}
