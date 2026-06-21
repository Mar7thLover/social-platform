import { BadRequestException, ConflictException, Inject, Injectable } from '@nestjs/common';
import { asc, eq, schema } from '@social/db';
import { v7 as uuidv7 } from 'uuid';
import { DB, type DbClient } from '../db/db.module';
import { MediaService } from '../media/media.service';

const SHORTCODE_RE = /^[a-z0-9_]{2,32}$/;

function serializeEmoji(e: typeof schema.customEmojis.$inferSelect) {
  return { id: e.id, shortcode: e.shortcode, url: e.url, category: e.category };
}

@Injectable()
export class EmojisService {
  constructor(
    @Inject(DB) private readonly db: DbClient,
    private readonly media: MediaService,
  ) {}

  async list() {
    const rows = await this.db
      .select()
      .from(schema.customEmojis)
      .orderBy(asc(schema.customEmojis.shortcode))
      .limit(500);
    return rows.map(serializeEmoji);
  }

  async create(actorId: string, shortcode: string, file?: Express.Multer.File) {
    const code = shortcode.trim().toLowerCase();
    if (!SHORTCODE_RE.test(code)) {
      throw new BadRequestException('shortcode must be 2-32 chars of a-z, 0-9, underscore');
    }
    const [existing] = await this.db
      .select({ id: schema.customEmojis.id })
      .from(schema.customEmojis)
      .where(eq(schema.customEmojis.shortcode, code))
      .limit(1);
    if (existing) throw new ConflictException('shortcode already exists');

    const stored = await this.media.storeImage(actorId, file, 'emoji');
    const [row] = await this.db
      .insert(schema.customEmojis)
      .values({ id: uuidv7(), shortcode: code, url: stored.url, createdByActorId: actorId })
      .returning();
    return serializeEmoji(row!);
  }
}
