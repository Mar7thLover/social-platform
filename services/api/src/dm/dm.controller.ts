import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, type JwtPayload } from '../auth/jwt-auth.guard';
import { DmService } from './dm.service';
import { SendDmDto } from './dto';

@Controller('dm')
@UseGuards(JwtAuthGuard)
export class DmController {
  constructor(private readonly dm: DmService) {}

  @Get()
  list(@CurrentUser() user: JwtPayload | undefined) {
    return this.dm.listThreads(this.actorId(user));
  }

  @Get('unread')
  unread(@CurrentUser() user: JwtPayload | undefined) {
    return this.dm.unreadTotal(this.actorId(user));
  }

  @Get('with/:actorId')
  openWith(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('actorId', ParseUUIDPipe) actorId: string,
  ) {
    return this.dm.openWith(this.actorId(user), actorId);
  }

  @Get(':threadId/messages')
  history(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('threadId', ParseUUIDPipe) threadId: string,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ) {
    return this.dm.history(this.actorId(user), threadId, { limit, before });
  }

  @Post(':threadId/read')
  markRead(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('threadId', ParseUUIDPipe) threadId: string,
  ) {
    return this.dm.markRead(this.actorId(user), threadId);
  }

  @Post(':threadId/messages')
  send(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('threadId', ParseUUIDPipe) threadId: string,
    @Body() dto: SendDmDto,
  ) {
    return this.dm.send(this.actorId(user), threadId, dto);
  }

  private actorId(user: JwtPayload | undefined): string {
    if (!user) throw new UnauthorizedException();
    return user.actorId;
  }
}
