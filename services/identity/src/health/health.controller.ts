import { Controller, Get, HttpStatus, Inject, Res } from '@nestjs/common';
import { sql } from '@social/db';
import type { Response } from 'express';
import { DB, type DbClient } from '../db/db.module';

@Controller('health')
export class HealthController {
  constructor(@Inject(DB) private readonly db: DbClient) {}

  @Get()
  async health(@Res() res: Response) {
    const dbOk = await this.pingDb();
    const status = dbOk ? 'ok' : 'error';
    res
      .status(dbOk ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
      .json({ status, service: 'identity', ts: new Date().toISOString(), checks: { db: status } });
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
