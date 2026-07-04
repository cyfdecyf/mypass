// Web Crypto wrappers for the two primitives MyPass needs:
//   1. PBKDF2-HMAC-SHA512 key derivation (512-bit key)
//   2. HMAC-SHA512 signing of the per-site input
//
// Compatibility note: the legacy CryptoJS code used a hand-rolled PBKDF2 loop
// whose block index was the OneShallPass WEB_PW key-mode constant (0x1), which
// is exactly the standard PBKDF2 first-block index of 1. Verified against the
// golden vectors that Web Crypto's PBKDF2 reproduces the legacy derived key
// byte-for-byte. See tests/_legacy/golden-vectors.json.

const encoder = new TextEncoder();

/**
 * Derive the 512-bit web-password key from passphrase + salt.
 * Equivalent to the legacy run_key_derivation(_, _, _, WEB_PW).
 */
export async function deriveWebPwKey(
  salt: string,
  passphrase: string,
  iterations: number,
): Promise<ArrayBuffer> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveBits'],
  );

  return crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: encoder.encode(salt),
      iterations,
      hash: 'SHA-512',
    },
    keyMaterial,
    512, // dkLen, in bits — one SHA-512 block
  );
}

/**
 * Compute HMAC-SHA512(message, key) and return raw bytes.
 * The legacy code signed a CryptoJS WordArray built from the msgpack bytes;
 * we sign the same raw bytes directly, which is equivalent.
 */
export async function hmacSha512(
  message: Uint8Array,
  key: ArrayBuffer,
): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign'],
  );
  // The @msgpack/msgpack return type is Uint8Array<ArrayBufferLike>; Web Crypto
  // needs a concrete BufferSource. The library never uses shared memory, so a
  // cast is safe here.
  return crypto.subtle.sign('HMAC', cryptoKey, message as BufferSource);
}

/** Base64-encode an ArrayBuffer using the standard alphabet (matches CryptoJS). */
export function toBase64(bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < view.byteLength; i++) {
    binary += String.fromCharCode(view[i]!);
  }
  return btoa(binary);
}
