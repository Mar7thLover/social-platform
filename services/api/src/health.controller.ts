import { Controller, Get, HttpStatus, Inject, Res } from '@nestjs/common';
import { sql } from '@social/db';
import type { Response } from 'express';
import { BUS, type Publisher } from './bus/bus.module';
import { DB, type DbClient } from './db/db.module';

@Controller('health')
export class HealthController {
  constructor(
    @Inject(DB) private readonly db: DbClient,
    @Inject(BUS) private readonly bus: Publisher,
  ) {}

  @Get()
  async health(@Res() res: Response) {
    const [dbOk, redisOk] = await Promise.all([this.pingDb(), this.bus.ping()]);
    const healthy = dbOk && redisOk;
    res.status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE).json({
      status: healthy ? 'ok' : 'error',
      service: 'api',
      ts: new Date().toISOString(),
      checks: { db: dbOk ? 'ok' : 'error', redis: redisOk ? 'ok' : 'error' },
    });
  }

  private async pingDb(): Promise<boolean> {
    try {
      await this.db.execute(sql`select 1`);
      return true;
    } catch {
      return false;
    }
  }
}
