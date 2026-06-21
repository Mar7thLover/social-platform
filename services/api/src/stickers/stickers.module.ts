import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { MediaModule } from '../media/media.module';
import { StickersController } from './stickers.controller';
import { StickersService } from './stickers.service';

@Module({
  imports: [MediaModule],
  controllers: [StickersController],
  providers: [StickersService, JwtAuthGuard],
})
export class StickersModule {}
