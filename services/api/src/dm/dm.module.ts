import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DmController } from './dm.controller';
import { DmService } from './dm.service';

@Module({
  controllers: [DmController],
  providers: [DmService, JwtAuthGuard],
  exports: [DmService],
})
export class DmModule {}
