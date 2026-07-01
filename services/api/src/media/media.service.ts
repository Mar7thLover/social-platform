import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, eq, inArray, isNull, schema } from '@social/db';
import { imageSize } from 'image-size';
import { v7 as uuidv7 } from 'uuid';
import { serializeMedia } from '../common/serializers';
import { DB, type DbClient } from '../db/db.module';

/** Accepts either the root client or a transaction. */
type Updater = Pick<DbClient, 'update'>;

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_VIDEO_BYTES = 64 * 1024 * 1024; // 64MB
const IMAGE_EXT = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/gif', 'gif'],
  ['image/webp', 'webp'],
  ['image/avif', 'avif'],
]);
const VIDEO_EXT = new Map<string, string>([
  ['video/mp4', 'mp4'],
  ['video/webm', 'webm'],
  ['video/quicktime', 'mov'],
]);

type MediaRow = typeof schema.mediaAttachments.$inferSelect;

@Injectable()
export class MediaService {
  private readonly logger = new Logger('MediaService');
  private readonly s3: S3Client;
  private readonly bucket: string;
  private readonly publicBase: string;

  constructor(
    @Inject(DB) private readonly db: DbClient,
    config: ConfigService,
  ) {
    const endpoint = config.getOrThrow<string>('S3_ENDPOINT').replace(/\/$/, '');
    this.bucket = config.get<string>('S3_BUCKET') ?? 'media';
    this.publicBase = `${endpoint}/${this.bucket}`;
    this.s3 = new S3Client({
      endpoint,
      region: config.get<string>('S3_REGION') ?? 'us-east-1',
      forcePathStyle: (config.get<string>('S3_FORCE_PATH_STYLE') ?? 'true') !== 'false',
      credentials: {
        accessKeyId: config.getOrThrow<string>('S3_ACCESS_KEY'),
        secretAccessKey: config.getOrThrow<string>('S3_SECRET_KEY'),
      },
    });
  }

  /** Validate + push an image (or video, when allowed) to object storage; returns metadata (no DB row). */
  async storeImage(
    actorId: string,
    file?: Express.Multer.File,
    prefix = 'uploads',
    allowVideo = false,
  ) {
    if (!file) throw new BadRequestException('file is required');
    const isVideo = file.mimetype.startsWith('video/');
    if (isVideo && !allowVideo) throw new BadRequestException('images only');
    const ext = isVideo ? VIDEO_EXT.get(file.mimetype) : IMAGE_EXT.get(file.mimetype);
    if (!ext) throw new BadRequestException('unsupported file type');
    const max = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (file.size > max) {
      throw new BadRequestException(`file too large (max ${Math.round(max / 1024 / 1024)}MB)`);
    }

    let width: number | null = null;
    let height: number | null = null;
    if (!isVideo) {
      try {
        const dim = imageSize(file.buffer);
        width = dim.width ?? null;
        height = dim.height ?? null;
      } catch (err) {
        this.logger.warn(`imageSize extraction failed (non-fatal): ${(err as Error).message}`);
      }
    }

    const key = `${prefix}/${actorId}/${uuidv7()}.${ext}`;
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
        ContentLength: file.size,
      }),
    );
    return {
      key,
      url: `${this.publicBase}/${key}`,
      width,
      height,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      type: isVideo ? ('video' as const) : ('image' as const),
    };
  }

  /** Proxy-upload an image/video to object storage and record a draft attachment (no post yet). */
  async upload(actorId: string, file?: Express.Multer.File) {
    const stored = await this.storeImage(actorId, file, 'uploads', true);
    const [row] = await this.db
      .insert(schema.mediaAttachments)
      .values({
        id: uuidv7(),
        actorId,
        type: stored.type,
        storageKey: stored.key,
        url: stored.url,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        width: stored.width,
        height: stored.height,
      })
      .returning();
    return serializeMedia(row!);
  }

  /** Attach the actor's own draft media (postId still null) to a post. */
  async attachToPost(
    db: Updater,
    actorId: string,
    mediaIds: string[],
    postId: string,
  ): Promise<void> {
    if (!mediaIds.length) return;
    await db
      .update(schema.mediaAttachments)
      .set({ postId })
      .where(
        and(
          inArray(schema.mediaAttachments.id, mediaIds),
          eq(schema.mediaAttachments.actorId, actorId),
          isNull(schema.mediaAttachments.postId),
        ),
      );
  }

  /** Media grouped by postId, for serializing a page of posts in one query. */
  async forPosts(postIds: string[]): Promise<Map<string, MediaRow[]>> {
    const map = new Map<string, MediaRow[]>();
    if (!postIds.length) return map;
    const rows = await this.db
      .select()
      .from(schema.mediaAttachments)
      .where(inArray(schema.mediaAttachments.postId, postIds));
    for (const r of rows) {
      if (!r.postId) continue;
      const arr = map.get(r.postId) ?? [];
      arr.push(r);
      map.set(r.postId, arr);
    }
    return map;
  }
}
