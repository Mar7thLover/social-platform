import { ArgumentsHost, ConflictException, UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AllExceptionsFilter } from './all-exceptions.filter';

function fakeHost() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const response = { status };
  const request = { method: 'POST', url: '/api/auth/login' };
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

    filter.catch(new UnauthorizedException('invalid credentials'), host);

    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({
      statusCode: 401,
      message: 'invalid credentials',
      error: 'Unauthorized',
    });
  });

  it('passes through ConflictException as-is', () => {
    const { host, status, json } = fakeHost();
    const filter = new AllExceptionsFilter();

    filter.catch(new ConflictException('email already registered'), host);

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({
      statusCode: 409,
      message: 'email already registered',
      error: 'Conflict',
    });
  });

  it('sanitizes unknown errors into a generic 500 without leaking internals', () => {
    const { host, status, json } = fakeHost();
    const filter = new AllExceptionsFilter();

    filter.catch(new Error('connect ECONNREFUSED 127.0.0.1:5432'), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({ statusCode: 500, message: 'Internal server error' });
    expect(JSON.stringify(json.mock.calls[0])).not.toContain('ECONNREFUSED');
  });
});
