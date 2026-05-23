// apps/api/src/health/health.controller.ts
import { Controller, Get } from '@nestjs/common';
import { pool } from '@carpool/db';

@Controller('health')
export class HealthController {
  @Get()
  async check() {
    let dbOk = false;
    try {
      await pool.query('SELECT 1');
      dbOk = true;
    } catch {}
    return { ok: dbOk, ts: Date.now() };
  }
}
