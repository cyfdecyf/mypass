import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

import { generate, clearKeyCache } from '../src/core/passwdgen';
import { deriveWebPwKey } from '../src/core/crypto';
import { encode as msgpackEncode } from '@msgpack/msgpack';
import { ONESHALLPASS_TAG } from '../src/core/config';

const __dirname = dirname(fileURLToPath(import.meta.url));
const vectorsPath = resolve(__dirname, '_legacy/golden-vectors.json');

interface GoldenVector {
  name: string;
  input: {
    site: string;
    salt: string;
    passphrase: string;
    itercnt: number;
    num_symbol: number;
    length: number;
    generation: number;
  };
  derivedKeyHex: string;
  hmacInputBytes_i0: number[];
  password: string;
}

const vectors: GoldenVector[] = JSON.parse(readFileSync(vectorsPath, 'utf8'));

describe('golden vectors — byte-level backward compatibility', () => {
  // The single most important test in the rewrite: the new implementation must
  // produce the exact same password the 2014 CryptoJS-based code produced.

  for (const v of vectors) {
    describe(`case: ${v.name}`, () => {
      it('derives the same 512-bit key (PBKDF2-HMAC-SHA512)', async () => {
        clearKeyCache();
        const key = await deriveWebPwKey(v.input.salt, v.input.passphrase, v.input.itercnt);
        const hex = bufToHex(key);
        expect(hex).toBe(v.derivedKeyHex);
      });

      it('produces identical msgpack bytes for the per-site HMAC input', () => {
        const msg = msgpackEncode([
          ONESHALLPASS_TAG, v.input.salt, v.input.site, v.input.generation, 0,
        ]);
        expect(Array.from(new Uint8Array(msg))).toEqual(v.hmacInputBytes_i0);
      });

      it('generates the same final password', async () => {
        clearKeyCache();
        const password = await generate({
          salt: v.input.salt,
          passphrase: v.input.passphrase,
          site: v.input.site,
          itercnt: v.input.itercnt,
          numSymbol: v.input.num_symbol,
          length: v.input.length,
          generation: v.input.generation,
        });
        expect(password).toBe(v.password);
      });
    });
  }
});

function bufToHex(buf: ArrayBuffer): string {
  const view = new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < view.byteLength; i++) {
    out += view[i]!.toString(16).padStart(2, '0');
  }
  return out;
}
