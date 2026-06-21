import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { HealthController } from './health.controller';
import { RealtimeGateway } from './realtime.gateway';

/**
 * Realtime Gateway — authenticates WebSocket clients and fans out domain events
 * (notifications now; presence & chat later) from the Redis event bus to the
 * right per-account rooms.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['../../.env', '.env'] }),
    JwtModule.register({ global: true }),
  ],
  controllers: [HealthController],
  providers: [RealtimeGateway],
})
export class AppModule {}
