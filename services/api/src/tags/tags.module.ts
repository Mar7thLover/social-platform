import { Module } from '@nestjs/common';
import { OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { MediaModule } from '../media/media.module';
import { TagsController } from './tags.controller';
import { TagsService } from './tags.service';

@Module({
  imports: [MediaModule],
  controllers: [TagsController],
  providers: [TagsService, OptionalJwtAuthGuard],
  exports: [TagsService],
})
export class TagsModule {}
