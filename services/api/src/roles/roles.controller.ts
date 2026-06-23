import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, type JwtPayload } from '../auth/jwt-auth.guard';
import { CreateRoleDto, ReorderRolesDto, UpdateRoleDto } from './dto';
import { RolesService } from './roles.service';

@Controller('communities/:slug/roles')
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  list(@Param('slug') slug: string) {
    return this.roles.listRoles(slug);
  }

  // Roles held by a specific member. Ordered before ':roleId' routes is moot for
  // GET (no GET ':roleId'), but keeps the member sub-resource explicit.
  @Get('members/:actorId')
  memberRoles(@Param('slug') slug: string, @Param('actorId', ParseUUIDPipe) actorId: string) {
    return this.roles.listMemberRoles(slug, actorId);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('slug') slug: string,
    @Body() dto: CreateRoleDto,
  ) {
    return this.roles.createRole(this.actorId(user), slug, dto);
  }

  // Reorder must precede the ':roleId' routes so it isn't captured as a uuid param.
  @Patch('reorder')
  @UseGuards(JwtAuthGuard)
  reorder(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('slug') slug: string,
    @Body() dto: ReorderRolesDto,
  ) {
    return this.roles.reorderRoles(this.actorId(user), slug, dto);
  }

  @Patch(':roleId')
  @UseGuards(JwtAuthGuard)
  update(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('slug') slug: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.roles.updateRole(this.actorId(user), slug, roleId, dto);
  }

  @Delete(':roleId')
  @UseGuards(JwtAuthGuard)
  remove(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('slug') slug: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
  ) {
    return this.roles.deleteRole(this.actorId(user), slug, roleId);
  }

  @Put(':roleId/members/:actorId')
  @UseGuards(JwtAuthGuard)
  assign(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('slug') slug: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Param('actorId', ParseUUIDPipe) actorId: string,
  ) {
    return this.roles.assignRole(this.actorId(user), slug, actorId, roleId);
  }

  @Delete(':roleId/members/:actorId')
  @UseGuards(JwtAuthGuard)
  unassign(
    @CurrentUser() user: JwtPayload | undefined,
    @Param('slug') slug: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Param('actorId', ParseUUIDPipe) actorId: string,
  ) {
    return this.roles.unassignRole(this.actorId(user), slug, actorId, roleId);
  }

  private actorId(user: JwtPayload | undefined): string {
    if (!user) throw new UnauthorizedException();
    return user.actorId;
  }
}
