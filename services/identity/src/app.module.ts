import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { DbModule } from './db/db.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Load the repo-root .env (shared with infra) first, then a local override.
      envFilePath: ['../../.env', '.env'],
    }),
    DbModule,
    AuthModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
