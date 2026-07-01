import { describe, expect, it } from 'vitest';
import { generateActorKeyPair } from './keys';

describe('generateActorKeyPair', () => {
  it('returns an object with publicKeyPem and privateKeyPem', () => {
    const pair = generateActorKeyPair();
    expect(pair).toHaveProperty('publicKeyPem');
    expect(pair).toHaveProperty('privateKeyPem');
  });

  it('generates a valid PEM-encoded public key', () => {
    const pair = generateActorKeyPair();
    expect(pair.publicKeyPem).toMatch(/^-----BEGIN PUBLIC KEY-----/);
    expect(pair.publicKeyPem).toMatch(/-----END PUBLIC KEY-----\n?$/);
  });

  it('generates a valid PEM-encoded private key', () => {
    const pair = generateActorKeyPair();
    expect(pair.privateKeyPem).toMatch(/^-----BEGIN PRIVATE KEY-----/);
    expect(pair.privateKeyPem).toMatch(/-----END PRIVATE KEY-----\n?$/);
  });

  it('generates unique keypairs on each call', () => {
    const pair1 = generateActorKeyPair();
    const pair2 = generateActorKeyPair();
    expect(pair1.publicKeyPem).not.toBe(pair2.publicKeyPem);
    expect(pair1.privateKeyPem).not.toBe(pair2.privateKeyPem);
  });

  it('generates RSA-2048 keys (public key is long enough)', () => {
    const pair = generateActorKeyPair();
    // RSA-2048 SPKI PEM is typically 400-500 characters
    expect(pair.publicKeyPem.length).toBeGreaterThan(300);
  });
});
