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
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto';

@Controller('channels')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post(':channelId/messages')
  send(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('channelId', ParseUUIDPipe) channelId: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.chat.send(this.actorId(user), channelId, dto);
  }

  @Get(':channelId/messages')
  history(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('channelId', ParseUUIDPipe) channelId: string,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ) {
    return this.chat.history(this.actorId(user), channelId, { limit, before });
  }

  private actorId(user: JwtPayload | undefined): string {
    if (!user) throw new UnauthorizedException();
    return user.actorId;
  }
}
