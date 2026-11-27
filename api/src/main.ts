import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import type { ExpressAdapter } from '@bull-board/express';
import { AppModule } from './app.module';
import { parseCorsUrls, resolveCorsOrigins } from './shared/config/cors';
import { BULL_BOARD_ADAPTER } from './core/queues/queues.constants';
import { BULL_BOARD_PATH } from './core/queues/bull-board.module';
import { bullBoardAuthMiddleware } from './core/queues/bull-board.middleware';

async function bootstrap() {
    const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: false });
    const config = app.get(ConfigService);
    const logger = new Logger('Bootstrap');

    app.set('trust proxy', 1);
    app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
    app.useBodyParser('json', { limit: '2mb' });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: false } }));
    app.enableShutdownHooks();

    const swaggerConfig = new DocumentBuilder()
        .setTitle('Procurement Intelligence API')
        .setDescription('Multi-tenant public procurement intelligence platform. Organization-scoped endpoints require the X-Organization-Id header.')
        .setVersion('1.0')
        .addBearerAuth()
        .build();
    SwaggerModule.setup('api', app, SwaggerModule.createDocument(app, swaggerConfig));

    const bullBoard = app.get<ExpressAdapter>(BULL_BOARD_ADAPTER);
    app.use(BULL_BOARD_PATH, bullBoardAuthMiddleware(config), bullBoard.getRouter());

    app.enableCors({
        origin: resolveCorsOrigins({
            nodeEnv: process.env.NODE_ENV,
            corsUrls: parseCorsUrls(process.env.CORS_URLS),
            appUrl: process.env.APP_URL,
            landingUrl: process.env.LANDING_URL,
        }),
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Organization-Id'],
        exposedHeaders: ['Content-Disposition'],
    });

    const port = process.env.PORT ? Number(process.env.PORT) : 3000;
    await app.listen(port);
    logger.log(`API listening on :${port} (docs at /api)`);
}
bootstrap();
