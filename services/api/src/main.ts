import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { parseAllowedOrigins } from './common/cors';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  // This is a pure JSON API (no HTML served), so disable the HTML-oriented CSP
  // directive and keep the rest of helmet's secure-by-default headers.
  app.use(helmet({ contentSecurityPolicy: false }));
  app.useGlobalFilters(new AllExceptionsFilter());

  const config = app.get(ConfigService);
  app.enableCors({ origin: parseAllowedOrigins(config.get('CORS_ORIGINS')), credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.enableShutdownHooks();

  const port = Number(config.get('API_PORT') ?? 4002);
  await app.listen(port);
  console.log(`[api] listening on http://localhost:${port}/api`);
}

void bootstrap();
