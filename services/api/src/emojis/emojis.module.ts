import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { MediaModule } from '../media/media.module';
import { EmojisController } from './emojis.controller';
import { EmojisService } from './emojis.service';

@Module({
  imports: [MediaModule],
  controllers: [EmojisController],
  providers: [EmojisService, JwtAuthGuard],
})
export class EmojisModule {}
