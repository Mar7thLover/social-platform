import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createDb, type DbClient } from '@social/db';

/** Injection token for the Drizzle client. Inject with `@Inject(DB)`. */
export const DB = 'DB_CLIENT';

export type { DbClient };

@Global()
@Module({
  providers: [
    {
      provide: DB,
      useFactory: (config: ConfigService): DbClient => {
        const url = config.getOrThrow<string>('DATABASE_URL');
        return createDb(url).db;
      },
      inject: [ConfigService],
    },
  ],
  exports: [DB],
})
export class DbModule {}
