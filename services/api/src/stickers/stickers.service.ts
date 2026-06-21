import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { desc, schema } from '@social/db';
import { v7 as uuidv7 } from 'uuid';
import { DB, type DbClient } from '../db/db.module';
import { MediaService } from '../media/media.service';

function serializeSticker(s: typeof schema.stickers.$inferSelect) {
  return { id: s.id, name: s.name, url: s.url };
}

@Injectable()
export class StickersService {
  constructor(
    @Inject(DB) private readonly db: DbClient,
    private readonly media: MediaService,
  ) {}

  async list() {
    const rows = await this.db
      .select()
      .from(schema.stickers)
      .orderBy(desc(schema.stickers.createdAt))
      .limit(500);
    return rows.map(serializeSticker);
  }

  async create(actorId: string, name: string, file?: Express.Multer.File) {
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 64) {
      throw new BadRequestException('name must be 1-64 characters');
    }
    const stored = await this.media.storeImage(actorId, file, 'sticker');
    const [row] = await this.db
      .insert(schema.stickers)
      .values({ id: uuidv7(), name: trimmed, url: stored.url, createdByActorId: actorId })
      .returning();
    return serializeSticker(row!);
  }
}
