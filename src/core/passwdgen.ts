// Stateless password generation, ported from legacy src/lib/passwdgen.coffee.
//
// Given (salt, passphrase, site, generation, options) this deterministically
// produces the same password the original 2014 extension produced — verified
// against tests/_legacy/golden-vectors.json. Changing any rule here breaks
// existing users' passwords.

import { encode as msgpackEncode } from '@msgpack/msgpack';
import { deriveWebPwKey, hmacSha512, toBase64 } from './crypto';
import { ONESHALLPASS_TAG, PW_MAX_SIZE, PW_MIN_SIZE } from './config';

// CryptoJS's Base64 alphabet — used to translate a base64 char into a symbol.
// The legacy symbol substitution reads the char's position in this exact
// alphabet, so it must not change.
const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
// Symbol map used by add_syms — order matters, length is 29.
const SYMBOL_MAP = '`~!@#$%^&*()-_+={}[]|;:,<>.?/';

export interface GenerateInput {
  salt: string;
  passphrase: string;
  site: string;
  /** PBKDF2 iteration count (already computed as 2^hashes). */
  itercnt: number;
  /** Number of symbol chars to inject (0-3). */
  numSymbol: number;
  /** Final password length (PW_MIN_SIZE..PW_MAX_SIZE). */
  length: number;
  /** Generation counter. */
  generation: number;
}

const isUpper = (c: number): boolean => charCode('A') <= c && c <= charCode('Z');
const isLower = (c: number): boolean => charCode('a') <= c && c <= charCode('z');
const isDigit = (c: number): boolean => charCode('0') <= c && c <= charCode('9');
const isValid = (c: number): boolean => isUpper(c) || isLower(c) || isDigit(c);

function charCode(s: string): number {
  return s.charCodeAt(0);
}

/**
 * The OneShallPass v2.0 validity filter. A candidate base64 string is "OK" iff:
 *   - the first PW_MIN_SIZE chars are each uppercase/lowercase/digit (no symbols),
 *     with at least 1 of each class and no more than 5 of any one class;
 *   - chars PW_MIN_SIZE..PW_MAX_SIZE-1 are alphanumeric (no symbols).
 */
function isOkPw(pw: string): boolean {
  let caps = 0;
  let lowers = 0;
  let digits = 0;

  for (let i = 0; i < PW_MIN_SIZE; i++) {
    const c = pw.charCodeAt(i);
    if (isDigit(c)) digits++;
    else if (isUpper(c)) caps++;
    else if (isLower(c)) lowers++;
    else return false;
  }

  const bad = (x: number): boolean => x === 0 || x > 5;
  if (bad(digits) || bad(lowers) || bad(caps)) return false;

  for (let i = PW_MIN_SIZE; i < PW_MAX_SIZE; i++) {
    if (!isValid(pw.charCodeAt(i))) return false;
  }

  return true;
}

/**
 * Pick which character class to replace with symbols: the one with the most
 * instances in the first PW_MIN_SIZE chars. Ties favour lowercase, then digit.
 * Returns the matching predicate.
 */
function findClassToSub(pw: string): ((c: number) => boolean) {
  let caps = 0;
  let lowers = 0;
  let digits = 0;
  for (let i = 0; i < PW_MIN_SIZE; i++) {
    const c = pw.charCodeAt(i);
    if (isDigit(c)) digits++;
    else if (isUpper(c)) caps++;
    else if (isLower(c)) lowers++;
  }

  if (lowers >= caps && lowers >= digits) return isLower;
  if (digits > lowers && digits >= caps) return isDigit;
  return isUpper;
}

/** Replace the first `n` chars of the chosen class with symbols. */
function addSyms(input: string, n: number): string {
  if (n <= 0) return input;
  const matches = findClassToSub(input);
  const indices: number[] = [];
  let remaining = n;
  for (let i = 0; i < PW_MIN_SIZE; i++) {
    if (matches(input.charCodeAt(i))) {
      indices.push(i);
      remaining--;
      if (remaining === 0) break;
    }
  }
  return translateAtIndices(input, indices);
}

/** Swap the chars at `indices` for symbols, using the base64→symbol mapping. */
function translateAtIndices(input: string, indices: number[]): string {
  let last = 0;
  let out = '';
  for (const index of indices) {
    out += input.slice(last, index);
    const c = input.charAt(index);
    const i = BASE64_ALPHABET.indexOf(c);
    out += SYMBOL_MAP.charAt(i % SYMBOL_MAP.length);
    last = index + 1;
  }
  out += input.slice(last);
  return out;
}

// Cache the derived key for the last (salt, passphrase, itercnt) tuple, since
// the generator is typically called many times with the same passphrase.
let cachedKey: { salt: string; passphrase: string; itercnt: number; key: ArrayBuffer } | null = null;

async function getCachedKey(salt: string, passphrase: string, itercnt: number): Promise<ArrayBuffer> {
  if (cachedKey && cachedKey.salt === salt && cachedKey.passphrase === passphrase && cachedKey.itercnt === itercnt) {
    return cachedKey.key;
  }
  const key = await deriveWebPwKey(salt, passphrase, itercnt);
  cachedKey = { salt, passphrase, itercnt, key };
  return key;
}

/**
 * Generate a site password. Pure + async (Web Crypto is async); no DOM access.
 * Throws only if the inputs are invalid; for valid inputs the inner retry loop
 * is guaranteed to terminate quickly in practice.
 */
export async function generate(input: GenerateInput): Promise<string> {
  const key = await getCachedKey(input.salt, input.passphrase, input.itercnt);

  // Counter mode: keep incrementing the per-call index until the candidate
  // passes isOkPw. In practice the first or second candidate always passes.
  let i = 0;
  let candidate = '';
  while (true) {
    const msg = msgpackEncode([
      ONESHALLPASS_TAG,
      input.salt,
      input.site,
      input.generation,
      i,
    ]);
    const sig = await hmacSha512(msg, key);
    const b64 = toBase64(sig);
    if (isOkPw(b64)) {
      candidate = b64;
      break;
    }
    i++;
  }

  return addSyms(candidate, input.numSymbol).slice(0, input.length);
}

/** Test hook: clear the derived-key cache (used by the test suite). */
export function clearKeyCache(): void {
  cachedKey = null;
}
