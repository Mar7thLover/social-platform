import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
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
import { UpdateProfileDto } from './dto';
import { ProfilesService } from './profiles.service';

@Controller('users')
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  updateMe(@CurrentUser() user: JwtPayload | undefined, @Body() dto: UpdateProfileDto) {
    if (!user) throw new UnauthorizedException();
    return this.profiles.updateProfile(user.actorId, dto);
  }

  @Get(':username')
  @UseGuards(OptionalJwtAuthGuard)
  profile(@Param('username') username: string, @CurrentUser() user: JwtPayload | undefined) {
    return this.profiles.getProfile(username, user?.actorId);
  }

  @Get(':username/posts')
  @UseGuards(OptionalJwtAuthGuard)
  posts(
    @Param('username') username: string,
    @CurrentUser() user: JwtPayload | undefined,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
    @Query('filter') filter?: string,
  ) {
    return this.profiles.getPosts(username, user?.actorId, { limit, before }, filter, user?.sub);
  }

  @Get(':username/activity')
  @UseGuards(OptionalJwtAuthGuard)
  activity(@Param('username') username: string, @Query('days') days?: string) {
    return this.profiles.getActivity(username, Number(days) || 120);
  }
}
