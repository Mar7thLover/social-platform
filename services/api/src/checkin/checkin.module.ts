import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CheckInController } from './checkin.controller';
import { CheckInService } from './checkin.service';

@Module({
  controllers: [CheckInController],
  providers: [CheckInService, JwtAuthGuard],
})
export class CheckInModule {}
