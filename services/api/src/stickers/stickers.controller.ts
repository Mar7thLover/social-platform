import {
  Body,
  Controller,
  Get,
  Post,
  UnauthorizedException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser, JwtAuthGuard, type JwtPayload } from '../auth/jwt-auth.guard';
import { StickersService } from './stickers.service';

@Controller('stickers')
export class StickersController {
  constructor(private readonly stickers: StickersService) {}

  @Get()
  list() {
    return this.stickers.list();
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 4 * 1024 * 1024 } }))
  create(
    @CurrentUser() user: JwtPayload | undefined,
    @Body('name') name: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!user) throw new UnauthorizedException();
    return this.stickers.create(user.actorId, name ?? '', file);
  }
}
