import {
  Controller,
  Post,
  UnauthorizedException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser, JwtAuthGuard, type JwtPayload } from '../auth/jwt-auth.guard';
import { MediaService } from './media.service';

@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 70 * 1024 * 1024 } }))
  upload(@CurrentUser() user: JwtPayload | undefined, @UploadedFile() file?: Express.Multer.File) {
    if (!user) throw new UnauthorizedException();
    return this.media.upload(user.actorId, file);
  }
}
