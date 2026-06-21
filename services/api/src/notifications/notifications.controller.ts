import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, type JwtPayload } from '../auth/jwt-auth.guard';
import { MarkReadDto } from './dto';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(
    @CurrentUser() user: JwtPayload | undefined,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ) {
    return this.notifications.list(this.accountId(user), { limit, before });
  }

  @Get('unread-count')
  unreadCount(@CurrentUser() user: JwtPayload | undefined) {
    return this.notifications.unreadCount(this.accountId(user));
  }

  @Post('read')
  markRead(@CurrentUser() user: JwtPayload | undefined, @Body() dto: MarkReadDto) {
    return this.notifications.markRead(this.accountId(user), dto.ids);
  }

  private accountId(user: JwtPayload | undefined): string {
    if (!user) throw new UnauthorizedException();
    return user.sub;
  }
}
