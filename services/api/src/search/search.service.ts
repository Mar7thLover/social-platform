import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, desc, eq, ilike, isNull, schema, sql } from '@social/db';
import { DB, type DbClient } from '../db/db.module';

/** Minimal structural types for the bits of the (ESM-only) meilisearch client we use. */
interface MeiliEnqueued {
  taskUid: number;
}
interface MeiliIndex {
  search(q: string, opts?: { limit?: number; filter?: string }): Promise<{ hits: unknown[] }>;
  addDocuments(docs: object[]): Promise<MeiliEnqueued>;
  updateSettings(settings: object): Promise<MeiliEnqueued>;
  deleteDocument(id: string): Promise<MeiliEnqueued>;
}
interface MeiliClient {
  index(uid: string): MeiliIndex;
  createIndex(uid: string, opts?: { primaryKey?: string }): Promise<MeiliEnqueued>;
  tasks: { waitForTask(taskUid: number): Promise<unknown> };
}

interface ActorDoc {
  id: string;
  type: string;
  username: string;
  handle: string;
  displayName: string | null;
  summary: string | null;
  avatarUrl: string | null;
  host: string;
  isLocal: boolean;
}
interface PostDoc {
  id: string;
  text: string;
  authorName: string;
  authorHandle: string;
  communityName: string | null;
  createdAt: number;
}

@Injectable()
export class SearchService implements OnModuleInit {
  private readonly logger = new Logger('SearchService');
  private readonly host?: string;
  private readonly apiKey?: string;
  private client?: MeiliClient;
  private enabled = false;

  constructor(
    @Inject(DB) private readonly db: DbClient,
    config: ConfigService,
  ) {
    this.host = config.get<string>('MEILI_HOST');
    this.apiKey = config.get<string>('MEILI_MASTER_KEY');
  }

  async onModuleInit() {
    if (!this.host) return;
    try {
      // meilisearch is ESM-only; load it dynamically from this CommonJS service.
      const { Meilisearch } = await import('meilisearch');
      this.client = new Meilisearch({
        host: this.host,
        apiKey: this.apiKey,
      }) as unknown as MeiliClient;
      await this.ensureIndexes();
      await this.reindexAll();
      this.enabled = true;
      this.logger.log('search indexes ready');
    } catch (err) {
      this.enabled = false;
      this.logger.warn(`search disabled (Meili unavailable): ${(err as Error).message}`);
    }
  }

  async search(q: string, limit = 8) {
    const query = q.trim();
    if (!query) return { actors: [], posts: [], tags: [] };
    const tagQuery = query.replace(/^#/, '').toLowerCase();
    const tagsPromise = this.db
      .select({ name: schema.tags.name, postCount: schema.tags.postCount })
      .from(schema.tags)
      .where(and(ilike(schema.tags.name, `${tagQuery}%`), sql`${schema.tags.postCount} > 0`))
      .orderBy(desc(schema.tags.postCount))
      .limit(limit)
      .catch(() => [] as { name: string; postCount: number }[]);

    if (!this.enabled || !this.client) {
      return { actors: [], posts: [], tags: await tagsPromise };
    }
    const [actors, posts, tags] = await Promise.all([
      this.client.index('actors').search(query, { limit }),
      this.client.index('posts').search(query, { limit }),
      tagsPromise,
    ]);
    return {
      actors: actors.hits as ActorDoc[],
      posts: posts.hits as PostDoc[],
      tags,
    };
  }

  /** Best-effort incremental indexing (fire-and-forget from write paths). */
  async indexActor(actorId: string): Promise<void> {
    if (!this.enabled || !this.client) return;
    try {
      const [a] = await this.db
        .select()
        .from(schema.actors)
        .where(eq(schema.actors.id, actorId))
        .limit(1);
      if (a?.isLocal) await this.client.index('actors').addDocuments([this.actorDoc(a)]);
    } catch (err) {
      this.logger.warn(`indexActor failed: ${(err as Error).message}`);
    }
  }

  async indexPost(postId: string): Promise<void> {
    if (!this.enabled || !this.client) return;
    try {
      const doc = await this.buildPostDoc(postId);
      if (doc) await this.client.index('posts').addDocuments([doc]);
    } catch (err) {
      this.logger.warn(`indexPost failed: ${(err as Error).message}`);
    }
  }

  async removePost(postId: string): Promise<void> {
    if (!this.enabled || !this.client) return;
    try {
      await this.client.index('posts').deleteDocument(postId);
    } catch (err) {
      this.logger.warn(`removePost failed: ${(err as Error).message}`);
    }
  }

  async removeActor(actorId: string): Promise<void> {
    if (!this.enabled || !this.client) return;
    try {
      await this.client.index('actors').deleteDocument(actorId);
    } catch (err) {
      this.logger.warn(`removeActor failed: ${(err as Error).message}`);
    }
  }

  // --- internals ---

  private async ensureIndexes() {
    const client = this.client!;
    await this.createIfMissing('actors');
    await this.createIfMissing('posts');
    await client.index('actors').updateSettings({
      searchableAttributes: ['displayName', 'username', 'handle', 'summary'],
      filterableAttributes: ['type', 'isLocal'],
    });
    await client.index('posts').updateSettings({
      searchableAttributes: ['text', 'authorName', 'communityName'],
      sortableAttributes: ['createdAt'],
    });
  }

  private async createIfMissing(uid: string) {
    try {
      const task = await this.client!.createIndex(uid, { primaryKey: 'id' });
      await this.client!.tasks.waitForTask(task.taskUid);
    } catch (err) {
      const msg = (err as Error).message ?? '';
      if (!msg.includes('already_exists') && !msg.includes('index_already_exists')) {
        this.logger.warn(`createIndex(${uid}) failed: ${msg}`);
      }
    }
  }

  private async reindexAll() {
    const client = this.client!;
    const actors = await this.db
      .select()
      .from(schema.actors)
      .where(eq(schema.actors.isLocal, true))
      .limit(5000);
    if (actors.length) {
      const t = await client.index('actors').addDocuments(actors.map((a) => this.actorDoc(a)));
      await client.tasks.waitForTask(t.taskUid);
    }

    const rows = await this.db
      .select({ post: schema.posts, author: schema.actors, community: schema.communities })
      .from(schema.posts)
      .innerJoin(schema.actors, eq(schema.actors.id, schema.posts.actorId))
      .leftJoin(schema.communities, eq(schema.communities.id, schema.posts.communityId))
      .where(isNull(schema.posts.deletedAt))
      .orderBy(desc(schema.posts.createdAt))
      .limit(5000);
    if (rows.length) {
      const docs = rows.map((r) => this.postDoc(r.post, r.author, r.community));
      const t = await client.index('posts').addDocuments(docs);
      await client.tasks.waitForTask(t.taskUid);
    }
  }

  private actorDoc(a: typeof schema.actors.$inferSelect): ActorDoc {
    return {
      id: a.id,
      type: a.type,
      username: a.username,
      handle: `@${a.username}@${a.host}`,
      displayName: a.displayName,
      summary: a.summary,
      avatarUrl: a.avatarUrl,
      host: a.host,
      isLocal: a.isLocal,
    };
  }

  private postDoc(
    p: typeof schema.posts.$inferSelect,
    author: typeof schema.actors.$inferSelect,
    community: typeof schema.communities.$inferSelect | null,
  ): PostDoc {
    return {
      id: p.id,
      text: [p.title, p.contentSource].filter(Boolean).join(' ').slice(0, 1000),
      authorName: author.displayName ?? author.username,
      authorHandle: `@${author.username}@${author.host}`,
      communityName: community?.name ?? null,
      createdAt: new Date(p.createdAt).getTime(),
    };
  }

  private async buildPostDoc(postId: string): Promise<PostDoc | null> {
    const [row] = await this.db
      .select({ post: schema.posts, author: schema.actors, community: schema.communities })
      .from(schema.posts)
      .innerJoin(schema.actors, eq(schema.actors.id, schema.posts.actorId))
      .leftJoin(schema.communities, eq(schema.communities.id, schema.posts.communityId))
      .where(eq(schema.posts.id, postId))
      .limit(1);
    if (!row || row.post.deletedAt) return null;
    return this.postDoc(row.post, row.author, row.community);
  }
}
