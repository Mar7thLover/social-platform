import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  CurrentUser,
  JwtAuthGuard,
  OptionalJwtAuthGuard,
  type JwtPayload,
} from '../auth/jwt-auth.guard';
import { CommunitiesService } from './communities.service';
import {
  CreateChannelDto,
  CreateCommunityDto,
  ReviewMembershipDto,
  SetMemberRoleDto,
  UpdateChannelDto,
  UpdateCommunityDto,
} from './dto';

@Controller('communities')
export class CommunitiesController {
  constructor(private readonly communities: CommunitiesService) {}

  @Get()
  list() {
    return this.communities.listCommunities();
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser() user: JwtPayload | undefined, @Body() dto: CreateCommunityDto) {
    return this.communities.createCommunity(this.actorId(user), dto);
  }

  @Get(':slug')
  @UseGuards(OptionalJwtAuthGuard)
  get(@Param('slug') slug: string, @CurrentUser() user: JwtPayload | undefined) {
    return this.communities.getCommunity(slug, user?.actorId);
  }

  @Patch(':slug')
  @UseGuards(JwtAuthGuard)
  update(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('slug') slug: string,
    @Body() dto: UpdateCommunityDto,
  ) {
    return this.communities.updateCommunity(this.actorId(user), slug, dto);
  }

  @Get(':slug/channels')
  channels(@Param('slug') slug: string) {
    return this.communities.listChannels(slug);
  }

  @Get(':slug/members')
  members(@Param('slug') slug: string) {
    return this.communities.listMembers(slug);
  }

  @Post(':slug/channels')
  @UseGuards(JwtAuthGuard)
  createChannel(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('slug') slug: string,
    @Body() dto: CreateChannelDto,
  ) {
    return this.communities.createChannel(this.actorId(user), slug, dto);
  }

  @Patch(':slug/channels/:channelId')
  @UseGuards(JwtAuthGuard)
  updateChannel(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('slug') slug: string,
    @Param('channelId', ParseUUIDPipe) channelId: string,
    @Body() dto: UpdateChannelDto,
  ) {
    return this.communities.updateChannel(this.actorId(user), slug, channelId, dto);
  }

  @Delete(':slug/channels/:channelId')
  @UseGuards(JwtAuthGuard)
  deleteChannel(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('slug') slug: string,
    @Param('channelId', ParseUUIDPipe) channelId: string,
  ) {
    return this.communities.deleteChannel(this.actorId(user), slug, channelId);
  }

  @Post(':slug/channels/:channelId/default')
  @UseGuards(JwtAuthGuard)
  setDefaultChannel(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('slug') slug: string,
    @Param('channelId', ParseUUIDPipe) channelId: string,
  ) {
    return this.communities.setDefaultChannel(this.actorId(user), slug, channelId);
  }

  @Delete(':slug')
  @UseGuards(JwtAuthGuard)
  deleteCommunity(@CurrentUser() user: JwtPayload | undefined, @Param('slug') slug: string) {
    return this.communities.deleteCommunity(this.actorId(user), slug);
  }

  @Patch(':slug/members/:actorId')
  @UseGuards(JwtAuthGuard)
  setMemberRole(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('slug') slug: string,
    @Param('actorId', ParseUUIDPipe) actorId: string,
    @Body() dto: SetMemberRoleDto,
  ) {
    return this.communities.setMemberRole(this.actorId(user), slug, actorId, dto.role);
  }

  @Post(':slug/members/:actorId/review')
  @UseGuards(JwtAuthGuard)
  reviewMember(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('slug') slug: string,
    @Param('actorId', ParseUUIDPipe) actorId: string,
    @Body() dto: ReviewMembershipDto,
  ) {
    return this.communities.reviewMembership(this.actorId(user), slug, actorId, dto.action);
  }

  @Post(':slug/join')
  @UseGuards(JwtAuthGuard)
  join(@CurrentUser() user: JwtPayload | undefined, @Param('slug') slug: string) {
    return this.communities.joinCommunity(this.actorId(user), slug);
  }

  @Delete(':slug/leave')
  @UseGuards(JwtAuthGuard)
  leave(@CurrentUser() user: JwtPayload | undefined, @Param('slug') slug: string) {
    return this.communities.leaveCommunity(this.actorId(user), slug);
  }

  private actorId(user: JwtPayload | undefined): string {
    if (!user) throw new UnauthorizedException();
    return user.actorId;
  }
}
