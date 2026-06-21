import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { NotificationsModule } from '../notifications/notifications.module';
import { SocialController } from './social.controller';
import { SocialService } from './social.service';

@Module({
  imports: [NotificationsModule],
  controllers: [SocialController],
  providers: [SocialService, JwtAuthGuard],
  exports: [SocialService],
})
export class SocialModule {}
