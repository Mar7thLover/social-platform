import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { parseAllowedOrigins } from './common/cors';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');

  const config = app.get(ConfigService);
  app.enableCors({ origin: parseAllowedOrigins(config.get('CORS_ORIGINS')), credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();

  const port = Number(config.get('IDENTITY_PORT') ?? 4001);
  await app.listen(port);
  console.log(`[identity] listening on http://localhost:${port}/api`);
}

void bootstrap();
