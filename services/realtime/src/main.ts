import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { parseAllowedOrigins } from './common/cors';
import { ConfiguredIoAdapter } from './common/io-adapter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.use(helmet({ contentSecurityPolicy: false }));
  app.useGlobalFilters(new AllExceptionsFilter());

  const config = app.get(ConfigService);
  const allowedOrigins = parseAllowedOrigins(config.get('CORS_ORIGINS'));
  app.enableCors({ origin: allowedOrigins, credentials: true });
  app.useWebSocketAdapter(new ConfiguredIoAdapter(app, allowedOrigins));
  app.enableShutdownHooks();

  const port = Number(config.get('REALTIME_PORT') ?? 4003);
  await app.listen(port);
  console.log(`[realtime] listening on http://localhost:${port}/api (socket.io on same port)`);
}

void bootstrap();
