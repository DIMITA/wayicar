import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { HttpExceptionFilter } from './common/errors/http-exception.filter';
import { parseTrustProxy } from './config/trust-proxy';
import { LocalFileStorage, PUBLIC_FILES_PREFIX } from './storage/file-storage';

/** Configuration partagée par main.ts et les tests e2e. */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get(ConfigService);
  app.set('trust proxy', parseTrustProxy(config.get<string>('TRUST_PROXY', 'false')));
  app.use(helmet());
  const origins = config.get<string>('ALLOWED_ORIGINS', '').split(',').filter(Boolean);
  app.enableCors({ origin: origins.length ? origins : false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useStaticAssets(app.get(LocalFileStorage).rootDir(), {
    prefix: PUBLIC_FILES_PREFIX,
    index: false,
  });
}
