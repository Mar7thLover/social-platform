import {
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, type JwtPayload } from '../auth/jwt-auth.guard';
import { SocialService } from './social.service';

@Controller('follows')
@UseGuards(JwtAuthGuard)
export class SocialController {
  constructor(private readonly social: SocialService) {}

  @Post(':actorId')
  follow(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('actorId', ParseUUIDPipe) actorId: string,
  ) {
    return this.social.follow(this.actorId(user), actorId);
  }

  @Post(':actorId/accept')
  acceptFollow(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('actorId', ParseUUIDPipe) actorId: string,
  ) {
    return this.social.respondToFollowRequest(this.actorId(user), actorId, true);
  }

  @Post(':actorId/reject')
  rejectFollow(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('actorId', ParseUUIDPipe) actorId: string,
  ) {
    return this.social.respondToFollowRequest(this.actorId(user), actorId, false);
  }

  @Delete(':actorId')
  unfollow(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('actorId', ParseUUIDPipe) actorId: string,
  ) {
    return this.social.unfollow(this.actorId(user), actorId);
  }

  private actorId(user: JwtPayload | undefined): string {
    if (!user) throw new UnauthorizedException();
    return user.actorId;
  }
}
