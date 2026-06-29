import { Module } from '@nestjs/common';
import { JwtAuthGuard, OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { NotificationsModule } from '../notifications/notifications.module';
import { SearchModule } from '../search/search.module';
import { CommunitiesController } from './communities.controller';
import { CommunitiesService } from './communities.service';

@Module({
  imports: [SearchModule, NotificationsModule],
  controllers: [CommunitiesController],
  providers: [CommunitiesService, JwtAuthGuard, OptionalJwtAuthGuard],
  exports: [CommunitiesService],
})
export class CommunitiesModule {}
