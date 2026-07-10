import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, OptionalJwtAuthGuard, type JwtPayload } from '../auth/jwt-auth.guard';
import { TagsService } from './tags.service';

@Controller('tags')
export class TagsController {
  constructor(private readonly tags: TagsService) {}

  @Get('trending')
  trending(@Query('limit') limit?: string) {
    return this.tags.trending(limit ? Number(limit) : 10);
  }

  @Get('search')
  search(@Query('q') q?: string, @Query('limit') limit?: string) {
    return this.tags.search(q ?? '', limit ? Number(limit) : 8);
  }

  @Get(':name')
  get(@Param('name') name: string) {
    return this.tags.getByName(decodeURIComponent(name));
  }

  @Get(':name/posts')
  @UseGuards(OptionalJwtAuthGuard)
  posts(
    @Param('name') name: string,
    @CurrentUser() user: JwtPayload | undefined,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ) {
    return this.tags.timeline(
      decodeURIComponent(name),
      user?.actorId,
      { limit, before },
      user?.sub,
    );
  }
}
