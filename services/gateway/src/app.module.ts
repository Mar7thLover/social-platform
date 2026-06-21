import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from './health.controller';

/**
 * API Gateway / BFF entrypoint. For now it only exposes health; it will grow
 * into the auth-verifying, rate-limiting aggregation layer in front of the
 * domain services (identity, communities, content, timeline, ...).
 */
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, envFilePath: ['../../.env', '.env'] })],
  controllers: [HealthController],
})
export class AppModule {}
