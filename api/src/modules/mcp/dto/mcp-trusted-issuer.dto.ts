import { ApiProperty } from '@nestjs/swagger';
import { IsUrl, MaxLength } from 'class-validator';

export class SetMcpTrustedIssuerDto {
    @ApiProperty({ description: 'Exact issuer URL of the identity provider, e.g. https://identity.anthropic.com/issuers/iss_...' })
    @IsUrl({ protocols: ['https'], require_protocol: true, require_tld: true }, { message: 'issuer must be an https URL' })
    @MaxLength(500)
    issuer: string;
}
