import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { BusModule } from './bus/bus.module';
import { ChatModule } from './chat/chat.module';
import { CheckInModule } from './checkin/checkin.module';
import { CommunitiesModule } from './communities/communities.module';
import { ContentModule } from './content/content.module';
import { DbModule } from './db/db.module';
import { DmModule } from './dm/dm.module';
import { EmojisModule } from './emojis/emojis.module';
import { HealthController } from './health.controller';
import { MediaModule } from './media/media.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PermissionsModule } from './permissions/permissions.module';
import { ProfilesModule } from './profiles/profiles.module';
import { RolesModule } from './roles/roles.module';
import { SearchModule } from './search/search.module';
import { SocialModule } from './social/social.module';
import { StickersModule } from './stickers/stickers.module';
import { TimelineModule } from './timeline/timeline.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['../../.env', '.env'] }),
    JwtModule.register({ global: true }),
    DbModule,
    BusModule,
    PermissionsModule,
    CommunitiesModule,
    ContentModule,
    SocialModule,
    TimelineModule,
    NotificationsModule,
    MediaModule,
    ChatModule,
    ProfilesModule,
    DmModule,
    SearchModule,
    EmojisModule,
    CheckInModule,
    StickersModule,
    RolesModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
