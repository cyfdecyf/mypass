// Storage abstraction. Two backends share one interface:
//   - extension: per-site options in chrome.storage.sync; salt in localStorage
//   - web/PWA:   everything in localStorage
//
// The split (salt local, options synced) matches the original extension on
// purpose, so existing installs keep working.

import { DEFAULT_OPTIONS, OPTIONS_KEY, SALT_KEY, type SiteOptions } from './config';

/** A single stored options blob, JSON-stringified the way the legacy code wrote it. */
type RawOptions = string;

export interface Storage {
  /** Get the locally-stored salt (never synced). */
  getSalt(): string | null;
  setSalt(salt: string): void;

  /** Set options for a site (or the defaults key) as a JSON string. */
  set(site: string, json: RawOptions): Promise<void>;
  /** Get options JSON for a single site, or null if absent. */
  get(site: string): Promise<RawOptions | null>;
  /** Remove a site's stored options. */
  remove(site: string): Promise<void>;
  /** All site keys (excludes the defaults key). */
  allSites(): Promise<string[]>;
  /** The full {site: json} map including the defaults key. */
  allEntries(): Promise<Record<string, RawOptions>>;
}

// ---------------------------------------------------------------------------
// localStorage-backed storage (used by the PWA; also backs the salt in ext).
// ---------------------------------------------------------------------------

const localGet = (key: string): string | null => (localStorage.getItem(key));
const localSet = (key: string, value: string): void => { localStorage.setItem(key, value); };
const localRemove = (key: string): void => { localStorage.removeItem(key); };

const LocalStorageBackend: Storage = {
  getSalt: () => localGet(SALT_KEY),
  setSalt: (salt) => localSet(SALT_KEY, salt),

  set: async (site, json) => localSet(site, json),
  get: async (site) => localGet(site),
  remove: async (site) => localRemove(site),

  allSites: async () =>
    Object.keys(localStorage).filter((k) => k !== SALT_KEY && k !== OPTIONS_KEY),

  allEntries: async () => {
    const out: Record<string, RawOptions> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k === null) continue;
      const v = localStorage.getItem(k);
      if (v !== null) out[k] = v;
    }
    return out;
  },
};

// ---------------------------------------------------------------------------
// Extension backend: chrome.storage.sync for options, localStorage for salt.
// ---------------------------------------------------------------------------

const ExtensionBackend: Storage = {
  getSalt: () => localGet(SALT_KEY),
  setSalt: (salt) => localSet(SALT_KEY, salt),

  set: (site, json) =>
    new Promise<void>((resolve, reject) => {
      const obj: Record<string, string> = { [site]: json };
      chrome.storage.sync.set(obj, () => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve();
      });
    }),

  get: (site) =>
    new Promise((resolve, reject) => {
      chrome.storage.sync.get(site, (items) => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else {
          const v = items[site];
          resolve(typeof v === 'string' ? v : null);
        }
      });
    }),

  remove: (site) =>
    new Promise<void>((resolve, reject) => {
      chrome.storage.sync.remove(site, () => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve();
      });
    }),

  allSites: () =>
    new Promise((resolve, reject) => {
      chrome.storage.sync.get(null, (items) => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve(Object.keys(items).filter((k) => k !== OPTIONS_KEY));
      });
    }),

  allEntries: () =>
    new Promise((resolve, reject) => {
      chrome.storage.sync.get(null, (items) => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve(items as Record<string, RawOptions>);
      });
    }),
};

/** True when running inside the extension (chrome.storage.sync is available). */
export const isExtension =
  typeof chrome !== 'undefined' &&
  typeof chrome.storage !== 'undefined' &&
  typeof chrome.storage.sync !== 'undefined';

/** Pick the right backend for the current environment. */
export function openStorage(): Storage {
  return isExtension ? ExtensionBackend : LocalStorageBackend;
}

// ---------------------------------------------------------------------------
// Helpers shared by the UI: parse/stringify options with safe defaults.
// ---------------------------------------------------------------------------

/** Parse a stored JSON string into SiteOptions, falling back to defaults. */
export function parseOptions(json: RawOptions | null): SiteOptions {
  if (!json) return { ...DEFAULT_OPTIONS };
  try {
    const parsed = JSON.parse(json) as Partial<SiteOptions>;
    return { ...DEFAULT_OPTIONS, ...parsed };
  } catch {
    return { ...DEFAULT_OPTIONS };
  }
}

/** Load the default options (stored under OPTIONS_KEY). */
export async function loadDefaultOptions(storage: Storage): Promise<SiteOptions> {
  return parseOptions(await storage.get(OPTIONS_KEY));
}

/** Save the default options under OPTIONS_KEY. */
export async function saveDefaultOptions(storage: Storage, opt: SiteOptions): Promise<void> {
  await storage.set(OPTIONS_KEY, JSON.stringify(opt));
}

/** Save per-site options under the site key. */
export async function saveSiteOptions(storage: Storage, site: string, opt: SiteOptions): Promise<void> {
  if (!site) return;
  await storage.set(site, JSON.stringify(opt));
}

export { OPTIONS_KEY, SALT_KEY };
