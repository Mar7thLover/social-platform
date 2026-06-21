import { Controller, Get, Post, UnauthorizedException, UseGuards } from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, type JwtPayload } from '../auth/jwt-auth.guard';
import { CheckInService } from './checkin.service';

@Controller('check-in')
@UseGuards(JwtAuthGuard)
export class CheckInController {
  constructor(private readonly checkin: CheckInService) {}

  @Get()
  status(@CurrentUser() user: JwtPayload | undefined) {
    if (!user) throw new UnauthorizedException();
    return this.checkin.status(user.actorId);
  }

  @Post()
  check(@CurrentUser() user: JwtPayload | undefined) {
    if (!user) throw new UnauthorizedException();
    return this.checkin.checkIn(user.actorId);
  }
}
