import { Module } from '@nestjs/common';
import { JwtAuthGuard, OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { CommunitiesModule } from '../communities/communities.module';
import { MediaModule } from '../media/media.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SearchModule } from '../search/search.module';
import { ContentController } from './content.controller';
import { ContentService } from './content.service';

@Module({
  imports: [NotificationsModule, MediaModule, CommunitiesModule, SearchModule],
  controllers: [ContentController],
  providers: [ContentService, JwtAuthGuard, OptionalJwtAuthGuard],
  exports: [ContentService],
})
export class ContentModule {}
