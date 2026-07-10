import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
import { ContentService } from './content.service';
import { CreatePostDto, ReactDto, UpdatePostDto } from './dto';

@Controller('posts')
export class ContentController {
  constructor(private readonly content: ContentService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser() user: JwtPayload | undefined, @Body() dto: CreatePostDto) {
    return this.content.createPost(this.actorId(user), dto);
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload | undefined) {
    return this.content.getPost(id, user?.actorId);
  }

  @Get(':id/replies')
  @UseGuards(OptionalJwtAuthGuard)
  replies(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload | undefined) {
    return this.content.listReplies(id, user?.actorId);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePostDto,
  ) {
    return this.content.updatePost(this.actorId(user), id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@CurrentUser() user: JwtPayload | undefined, @Param('id', ParseUUIDPipe) id: string) {
    return this.content.deletePost(this.actorId(user), id);
  }

  @Post(':id/pin')
  @UseGuards(JwtAuthGuard)
  pin(@CurrentUser() user: JwtPayload | undefined, @Param('id', ParseUUIDPipe) id: string) {
    return this.content.setPinned(this.actorId(user), id, true);
  }

  @Delete(':id/pin')
  @UseGuards(JwtAuthGuard)
  unpin(@CurrentUser() user: JwtPayload | undefined, @Param('id', ParseUUIDPipe) id: string) {
    return this.content.setPinned(this.actorId(user), id, false);
  }

  @Post(':id/repost')
  @UseGuards(JwtAuthGuard)
  repost(@CurrentUser() user: JwtPayload | undefined, @Param('id', ParseUUIDPipe) id: string) {
    return this.content.repost(this.actorId(user), id);
  }

  @Delete(':id/repost')
  @UseGuards(JwtAuthGuard)
  unrepost(@CurrentUser() user: JwtPayload | undefined, @Param('id', ParseUUIDPipe) id: string) {
    return this.content.unrepost(this.actorId(user), id);
  }

  @Post(':id/bookmark')
  @UseGuards(JwtAuthGuard)
  bookmark(@CurrentUser() user: JwtPayload | undefined, @Param('id', ParseUUIDPipe) id: string) {
    return this.content.bookmark(this.accountId(user), this.actorId(user), id);
  }

  @Delete(':id/bookmark')
  @UseGuards(JwtAuthGuard)
  unbookmark(@CurrentUser() user: JwtPayload | undefined, @Param('id', ParseUUIDPipe) id: string) {
    return this.content.unbookmark(this.accountId(user), this.actorId(user), id);
  }

  @Post(':id/reactions')
  @UseGuards(JwtAuthGuard)
  react(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReactDto,
  ) {
    return this.content.react(this.actorId(user), id, dto);
  }

  @Delete(':id/reactions')
  @UseGuards(JwtAuthGuard)
  unreact(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('emoji') emoji?: string,
  ) {
    return this.content.unreact(this.actorId(user), id, emoji);
  }

  private actorId(user: JwtPayload | undefined): string {
    if (!user) throw new UnauthorizedException();
    return user.actorId;
  }

  private accountId(user: JwtPayload | undefined): string {
    if (!user) throw new UnauthorizedException();
    return user.sub;
  }
}
