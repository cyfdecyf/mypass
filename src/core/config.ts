// Constants shared by the extension and the web/PWA build.
// Values are kept identical to the original 2014 extension so that existing
// users' stored options and generated passwords stay compatible.

export const OPTIONS_KEY = '##mypass_options##';
export const SALT_KEY = '##salt##';

/** Default per-site password options. Mirrors `config.options.default`. */
export interface SiteOptions {
  /** Number of symbol characters to inject (0-3). */
  nsym: number;
  /** Output password length (8-20). */
  len: number;
  /** Generation counter — bump to roll a new password for a site. */
  gen: number;
  /** PBKDF2 iteration count is 2^hashes. Range 1-16. */
  hashes: number;
  /** Optional stored username (convenience only, never secret). */
  uname?: string;
}

export const DEFAULT_OPTIONS: SiteOptions = {
  nsym: 0,
  len: 16,
  gen: 1,
  hashes: 8,
};

/** Password validity window, fixed by the OneShallPass v2.0 algorithm. */
export const PW_MIN_SIZE = 8;
export const PW_MAX_SIZE = 20;

/** Bounds for the UI selects — keep these in sync with the option inputs. */
export const SYMBOL_RANGE = [0, 1, 2, 3] as const;
export const LENGTH_RANGE = Array.from({ length: PW_MAX_SIZE - PW_MIN_SIZE + 1 }, (_, i) => i + PW_MIN_SIZE);
export const GENERATION_RANGE = Array.from({ length: 20 }, (_, i) => i + 1);
export const HASH_RANGE = Array.from({ length: 16 }, (_, i) => i + 1);

/** 1SP protocol tag, fixed by the algorithm — do not change. */
export const ONESHALLPASS_TAG = 'OneShallPass v2.0';
