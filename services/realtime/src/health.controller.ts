import { Controller, Get, HttpStatus, OnModuleDestroy, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRedisPing } from '@social/bus';
import type { Response } from 'express';

@Controller('health')
export class HealthController implements OnModuleDestroy {
  private readonly prober: ReturnType<typeof createRedisPing>;

  constructor(config: ConfigService) {
    this.prober = createRedisPing(config.getOrThrow<string>('REDIS_URL'));
  }

  @Get()
  async health(@Res() res: Response) {
    const redisOk = await this.prober.ping();
    res.status(redisOk ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE).json({
      status: redisOk ? 'ok' : 'error',
      service: 'realtime',
      ts: new Date().toISOString(),
      checks: { redis: redisOk ? 'ok' : 'error' },
    });
  }

  async onModuleDestroy() {
    await this.prober.close();
  }
}
