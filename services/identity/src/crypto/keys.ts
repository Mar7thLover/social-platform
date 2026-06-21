import { generateKeyPairSync } from 'node:crypto';

export interface KeyPairPem {
  publicKeyPem: string;
  privateKeyPem: string;
}

/**
 * Generate an RSA-2048 keypair for ActivityPub HTTP Signatures. RSA is the
 * widely interoperable default across the Fediverse; Ed25519 can be added as a
 * secondary key later. Generated at account creation, before any federation.
 */
export function generateActorKeyPair(): KeyPairPem {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  return {
    publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    privateKeyPem: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
  };
}
