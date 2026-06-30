import { IoAdapter } from '@nestjs/platform-socket.io';
import type { ServerOptions } from 'socket.io';

/**
 * Per-gateway `@WebSocketGateway({ cors })` options are evaluated at class
 * decoration time, before Nest's DI container (and therefore `ConfigService`)
 * exists — so the allowed origins can't be read from config there. This
 * adapter applies the allow-list at server-creation time instead, once the
 * app (and its config) is available.
 */
export class ConfiguredIoAdapter extends IoAdapter {
  constructor(
    app: unknown,
    private readonly allowedOrigins: string[],
  ) {
    super(app);
  }

  override createIOServer(port: number, options?: ServerOptions) {
    return super.createIOServer(port, {
      ...options,
      cors: { origin: this.allowedOrigins, credentials: true },
    });
  }
}
