// Shared reactive state for the password generator. Used by both the extension
// popup and the PWA. Built on Svelte 5 runes so the UI updates automatically.
//
// Responsibilities:
//   - hold salt/passphrase/site inputs and per-site options
//   - derive the generated password reactively (debounced)
//   - auto-load per-site options when the site changes
//   - persist salt + options as the user types

import type { SiteOptions } from '../core/config';
import { DEFAULT_OPTIONS, SYMBOL_RANGE, LENGTH_RANGE, GENERATION_RANGE, HASH_RANGE } from '../core/config';
import { generate, clearKeyCache } from '../core/passwdgen';
import {
  openStorage,
  parseOptions,
  loadDefaultOptions,
  saveDefaultOptions,
  saveSiteOptions,
  OPTIONS_KEY,
  type Storage,
} from '../core/storage';

export { SYMBOL_RANGE, LENGTH_RANGE, GENERATION_RANGE, HASH_RANGE };

// Per-call site-option state machine, mirroring the legacy OPTION_STATE flags.
const OptState = { NOT_FOUND: 0, LOADED: 1, SAVED: 2, CHANGED: 3 } as const;
type OptState = (typeof OptState)[keyof typeof OptState];

export interface GeneratorConfig {
  /** When true, persist salt + options (extension + PWA). When false (standalone), don't persist. */
  persist: boolean;
}

export function createGenerator(config: GeneratorConfig) {
  const storage: Storage = openStorage();

  // Inputs
  let salt = $state('');
  let passphrase = $state('');
  let site = $state('');
  let username = $state('');
  let numSymbol = $state(DEFAULT_OPTIONS.nsym);
  let length = $state(DEFAULT_OPTIONS.len);
  let generation = $state(DEFAULT_OPTIONS.gen);
  let hashes = $state(DEFAULT_OPTIONS.hashes);

  // Output + status
  let password = $state('');
  let generating = $state(false);
  let note = $state('');
  let showPassphrase = $state(false);

  // Internal
  let siteOptionState: OptState = OptState.NOT_FOUND;
  let defaultsLoaded = $state(false);
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let generateToken = 0;

  // ---- Salt persistence ---------------------------------------------------
  function initSalt() {
    const stored = storage.getSalt();
    if (stored) salt = stored;
  }

  // ---- Options load/save --------------------------------------------------
  function currentOptions(): SiteOptions {
    const opt: SiteOptions = { nsym: numSymbol, len: length, gen: generation, hashes };
    if (username) opt.uname = username;
    return opt;
  }

  function applyOptions(opt: SiteOptions) {
    username = opt.uname ?? '';
    numSymbol = opt.nsym ?? DEFAULT_OPTIONS.nsym;
    length = opt.len ?? DEFAULT_OPTIONS.len;
    generation = opt.gen ?? DEFAULT_OPTIONS.gen;
    hashes = opt.hashes ?? DEFAULT_OPTIONS.hashes;
  }

  async function loadDefaults() {
    const opt = await loadDefaultOptions(storage);
    applyOptions(opt);
    defaultsLoaded = true;
  }

  async function saveDefaults() {
    await saveDefaultOptions(storage, currentOptions());
  }

  async function loadSiteOptions() {
    if (!config.persist || !site) return;
    if (siteOptionState === OptState.LOADED || siteOptionState === OptState.SAVED) return;
    const json = await storage.get(site);
    if (json) {
      siteOptionState = OptState.LOADED;
      applyOptions(parseOptions(json));
    } else {
      siteOptionState = OptState.NOT_FOUND;
    }
  }

  async function saveSiteOpts(showNote = false) {
    if (!config.persist || !site) return;
    await saveSiteOptions(storage, site, currentOptions());
    siteOptionState = OptState.SAVED;
    if (showNote) note = `Options for ${site} saved.`;
  }

  // ---- Generation ---------------------------------------------------------
  function scheduleGenerate(delay = 500) {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => { void runGenerate(); }, delay);
  }

  async function runGenerate() {
    // Save options first (matches legacy behaviour).
    if (config.persist && site) {
      if (siteOptionState === OptState.NOT_FOUND || siteOptionState === OptState.CHANGED) {
        await saveSiteOpts();
      }
    }

    if (!site || !salt || !passphrase) {
      password = '';
      return;
    }

    const token = ++generateToken;
    generating = true;
    try {
      const result = await generate({
        salt,
        passphrase,
        site,
        itercnt: 1 << hashes,
        numSymbol,
        length,
        generation,
      });
      // Guard against out-of-order completion.
      if (token === generateToken) {
        password = result;
      }
    } catch (err) {
      if (token === generateToken) {
        note = `Generation failed: ${(err as Error).message}`;
      }
    } finally {
      if (token === generateToken) generating = false;
    }
  }

  // ---- Event handlers (called from components) ----------------------------
  function onSiteInput() {
    siteOptionState = OptState.CHANGED;
    scheduleGenerate();
  }

  async function onSiteChange() {
    // When the site fully changes (e.g. picked from autocomplete), load its options.
    siteOptionState = OptState.NOT_FOUND;
    await loadSiteOptions();
    scheduleGenerate(50);
  }

  function onOptionInput() {
    if (!site) return;
    siteOptionState = OptState.CHANGED;
    void runGenerate();
  }

  function onSaltInput() {
    if (config.persist) storage.setSalt(salt);
    scheduleGenerate();
  }

  function onUsernameInput() {
    if (!site || !config.persist) return;
    scheduleSaveSite();
  }

  let saveSiteTimer: ReturnType<typeof setTimeout> | null = null;
  function scheduleSaveSite() {
    if (saveSiteTimer) clearTimeout(saveSiteTimer);
    saveSiteTimer = setTimeout(() => { void saveSiteOpts(); }, 500);
  }

  function togglePassphrase() {
    showPassphrase = !showPassphrase;
  }

  function copyPassword() {
    if (!password) return;
    void navigator.clipboard.writeText(password).then(() => {
      note = 'Password copied.';
    });
  }

  // ---- Init ---------------------------------------------------------------
  async function init() {
    initSalt();
    if (config.persist) {
      await loadDefaults();
    } else {
      defaultsLoaded = true;
    }
    clearKeyCache();
  }

  return {
    // reactive state (exposed as getters for use in runes-friendly way)
    get salt() { return salt; },
    set salt(v: string) { salt = v; },
    get passphrase() { return passphrase; },
    set passphrase(v: string) { passphrase = v; },
    get site() { return site; },
    set site(v: string) { site = v; },
    get username() { return username; },
    set username(v: string) { username = v; },
    get numSymbol() { return numSymbol; },
    set numSymbol(v: number) { numSymbol = v; },
    get length() { return length; },
    set length(v: number) { length = v; },
    get generation() { return generation; },
    set generation(v: number) { generation = v; },
    get hashes() { return hashes; },
    set hashes(v: number) { hashes = v; },
    get password() { return password; },
    get generating() { return generating; },
    get note() { return note; },
    get showPassphrase() { return showPassphrase; },
    get defaultsLoaded() { return defaultsLoaded; },

    // storage handle (for the options-manager page)
    storage,

    // actions
    init,
    scheduleGenerate,
    onSiteInput,
    onSiteChange,
    onOptionInput,
    onSaltInput,
    onUsernameInput,
    togglePassphrase,
    copyPassword,
    saveSiteOpts,
    loadDefaults,
    saveDefaults,
  };
}

export type Generator = ReturnType<typeof createGenerator>;

// Re-export for the options manager to load all sites.
export { OPTIONS_KEY };
export type { Storage };
