import { Module } from '@nestjs/common';
import { JwtAuthGuard, OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { SearchModule } from '../search/search.module';
import { TimelineModule } from '../timeline/timeline.module';
import { ProfilesController } from './profiles.controller';
import { ProfilesService } from './profiles.service';

@Module({
  imports: [TimelineModule, SearchModule],
  controllers: [ProfilesController],
  providers: [ProfilesService, JwtAuthGuard, OptionalJwtAuthGuard],
})
export class ProfilesModule {}
