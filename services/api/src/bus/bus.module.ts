import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPublisher, type Publisher } from '@social/bus';

/** Injection token for the domain-event publisher. Inject with `@Inject(BUS)`. */
export const BUS = 'EVENT_BUS';

export type { Publisher };

@Global()
@Module({
  providers: [
    {
      provide: BUS,
      useFactory: (config: ConfigService): Publisher =>
        createPublisher(config.getOrThrow<string>('REDIS_URL')),
      inject: [ConfigService],
    },
  ],
  exports: [BUS],
})
export class BusModule {}
