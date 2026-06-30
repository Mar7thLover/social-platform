import { ArgumentsHost, ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AllExceptionsFilter } from './all-exceptions.filter';

function fakeHost() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const response = { status };
  const request = { method: 'GET', url: '/test' };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe('AllExceptionsFilter', () => {
  it('passes through known HttpExceptions with their original status + message', () => {
    const { host, status, json } = fakeHost();
    const filter = new AllExceptionsFilter();

    filter.catch(new NotFoundException('community not found'), host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      statusCode: 404,
      message: 'community not found',
      error: 'Not Found',
    });
  });

  it('preserves object-shaped HttpException responses (e.g. validation errors)', () => {
    const { host, status, json } = fakeHost();
    const filter = new AllExceptionsFilter();

    filter.catch(new ForbiddenException('missing permission: BAN_MEMBERS'), host);

    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({
      statusCode: 403,
      message: 'missing permission: BAN_MEMBERS',
      error: 'Forbidden',
    });
  });

  it('sanitizes unknown errors into a generic 500 without leaking internals', () => {
    const { host, status, json } = fakeHost();
    const filter = new AllExceptionsFilter();

    filter.catch(new Error('password authentication failed for user "social"'), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({ statusCode: 500, message: 'Internal server error' });
    expect(JSON.stringify(json.mock.calls[0])).not.toContain('password authentication failed');
  });

  it('sanitizes non-Error throwables (e.g. thrown strings) the same way', () => {
    const { host, status, json } = fakeHost();
    const filter = new AllExceptionsFilter();

    filter.catch('boom', host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({ statusCode: 500, message: 'Internal server error' });
  });
});
