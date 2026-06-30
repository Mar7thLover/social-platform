import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

/**
 * Catches every exception (not just `HttpException`s) so a raw, unhandled
 * error (DB driver error, programming bug, etc.) can never leak internal
 * details — stack traces, SQL, file paths — to the client. Known
 * `HttpException`s (UnauthorizedException, ConflictException,
 * ThrottlerException, ValidationPipe failures, ...) are passed through
 * unchanged so existing clients keep seeing the same `{ statusCode, message }`
 * shape they expect.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const payload =
        typeof body === 'string'
          ? { statusCode: status, message: body }
          : { statusCode: status, ...(body as Record<string, unknown>) };
      response.status(status).json(payload);
      return;
    }

    this.logger.error(
      `Unhandled exception on ${request?.method ?? 'UNKNOWN'} ${request?.url ?? ''}`,
      exception instanceof Error ? exception.stack : String(exception),
    );
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    });
  }
}
