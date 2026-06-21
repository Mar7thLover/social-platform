import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  const config = app.get(ConfigService);
  const port = Number(config.get('GATEWAY_PORT') ?? 4000);
  await app.listen(port);
  console.log(`[gateway] listening on http://localhost:${port}/api`);
}

void bootstrap();
