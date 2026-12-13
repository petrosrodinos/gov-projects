import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { MCP_INTERNAL_TOKEN_TTL_SECONDS } from '../mcp.constants';

/** Mints the short-lived regular access tokens the MCP layer uses to call the API as the user. */
@Injectable()
export class McpTokenService {
    private readonly secret: string;
    private readonly internalTokens = new Map<string, { token: string; expiresAt: number }>();

    constructor(
        private readonly jwt: JwtService,
        private readonly config: ConfigService,
    ) {
        this.secret = this.config.get('JWT_SECRET');
    }

    async internalAccessToken(user: { id: string; role: string }): Promise<string> {
        const cached = this.internalTokens.get(user.id);
        const now = Date.now();
        if (cached && cached.expiresAt - now > 30_000) return cached.token;
        const token = await this.jwt.signAsync({ id: user.id, role: user.role }, { secret: this.secret, expiresIn: MCP_INTERNAL_TOKEN_TTL_SECONDS });
        this.internalTokens.set(user.id, { token, expiresAt: now + MCP_INTERNAL_TOKEN_TTL_SECONDS * 1000 });
        return token;
    }
}
