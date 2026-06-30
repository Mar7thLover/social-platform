import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  CurrentUser,
  JwtAuthGuard,
  OptionalJwtAuthGuard,
  type JwtPayload,
} from '../auth/jwt-auth.guard';
import { TimelineService } from './timeline.service';

@Controller('timeline')
export class TimelineController {
  constructor(private readonly timeline: TimelineService) {}

  @Get('home')
  @UseGuards(JwtAuthGuard)
  home(
    @CurrentUser() user: JwtPayload | undefined,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ) {
    if (!user) throw new UnauthorizedException();
    return this.timeline.home(user.actorId, { limit, before }, user.sub);
  }

  @Get('bookmarks')
  @UseGuards(JwtAuthGuard)
  bookmarks(
    @CurrentUser() user: JwtPayload | undefined,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ) {
    if (!user) throw new UnauthorizedException();
    return this.timeline.bookmarks(user.sub, user.actorId, { limit, before });
  }

  @Get('public')
  @UseGuards(OptionalJwtAuthGuard)
  publicTimeline(
    @CurrentUser() user: JwtPayload | undefined,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ) {
    return this.timeline.publicTimeline(user?.actorId, { limit, before }, user?.sub);
  }

  @Get('community/:slug')
  @UseGuards(OptionalJwtAuthGuard)
  community(
    @Param('slug') slug: string,
    @CurrentUser() user: JwtPayload | undefined,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ) {
    return this.timeline.community(slug, user?.actorId, { limit, before }, user?.sub);
  }

  @Get('channel/:channelId')
  @UseGuards(OptionalJwtAuthGuard)
  channel(
    @Param('channelId', ParseUUIDPipe) channelId: string,
    @CurrentUser() user: JwtPayload | undefined,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ) {
    return this.timeline.channel(channelId, user?.actorId, { limit, before }, user?.sub);
  }
}
