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
import { EmojisService } from './emojis.service';

@Controller('emojis')
export class EmojisController {
  constructor(private readonly emojis: EmojisService) {}

  @Get()
  list() {
    return this.emojis.list();
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }))
  create(
    @CurrentUser() user: JwtPayload | undefined,
    @Body('shortcode') shortcode: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!user) throw new UnauthorizedException();
    return this.emojis.create(user.actorId, shortcode ?? '', file);
  }
}
