import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableCors({ origin: true, credentials: true });
  app.enableShutdownHooks();

  const config = app.get(ConfigService);
  const port = Number(config.get('REALTIME_PORT') ?? 4003);
  await app.listen(port);
  console.log(`[realtime] listening on http://localhost:${port}/api (socket.io on same port)`);
}

void bootstrap();
