import { Module } from '@nestjs/common';
import { JwtAuthGuard, OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { MediaModule } from '../media/media.module';
import { TimelineController } from './timeline.controller';
import { TimelineService } from './timeline.service';

@Module({
  imports: [MediaModule],
  controllers: [TimelineController],
  providers: [TimelineService, JwtAuthGuard, OptionalJwtAuthGuard],
  exports: [TimelineService],
})
export class TimelineModule {}
