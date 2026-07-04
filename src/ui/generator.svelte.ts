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

  // ---- Smart tab order ----------------------------------------------------
  // Desired Tab order across all focusable elements:
  //   salt → passphrase → site → Copy → username → toggle-plaintext → advanced
  //
  // Empty flow inputs come first (so the user fills them in sequence). The Copy
  // button follows immediately after, so once the last empty field is typed and
  // Tab is pressed, focus lands on Copy. Already-filled flow inputs are demoted
  // to after Copy but still before username — so a fully-filled form goes
  // Copy → username, skipping nothing. Every focusable element gets an explicit
  // tabindex so the browser never falls back to DOM-order (tabindex 0).
  const FLOW_FIELDS = ['salt', 'passphrase', 'site'] as const;
  type FlowField = (typeof FLOW_FIELDS)[number];

  function valueOf(field: FlowField): string {
    if (field === 'salt') return salt;
    if (field === 'passphrase') return passphrase;
    return site;
  }

  // Reactive: recomputes whenever salt/passphrase/site change.
  // Returns explicit indices for every focusable element in the form.
  let flow = $derived.by(() => {
    let next = 1;
    const emptyMap: Record<FlowField, number> = { salt: 0, passphrase: 0, site: 0 };
    const filled: FlowField[] = [];

    // Empty inputs first, in declared order.
    for (const f of FLOW_FIELDS) {
      if (valueOf(f) === '') {
        emptyMap[f] = next++;
      } else {
        filled.push(f);
      }
    }
    // Copy button immediately after the empty inputs.
    const copyTab = next++;
    // Then the already-filled inputs (still before username/toggle/advanced).
    const filledMap: Record<FlowField, number> = { salt: 0, passphrase: 0, site: 0 };
    for (const f of filled) {
      filledMap[f] = next++;
    }
    // Merge: each field keeps its empty-index if empty, else its filled-index.
    const map: Record<FlowField, number> = {
      salt: emptyMap.salt || filledMap.salt,
      passphrase: emptyMap.passphrase || filledMap.passphrase,
      site: emptyMap.site || filledMap.site,
    };
    return { map, copyTab, afterCopy: next };
  });

  /** Tabindex for a flow input. */
  function tabindexFor(field: FlowField): number {
    return flow.map[field];
  }

  /** Tabindex for the Copy button — right after the empty inputs. */
  function copyTabindex(): number {
    return flow.copyTab;
  }

  /** Tabindex for elements that come after Copy (username, toggle, advanced). */
  function tabindexAfterCopy(offset = 0): number {
    return flow.afterCopy + offset;
  }

  /** Focus the first empty flow input (called once on mount). */
  function focusFirstEmpty() {
    for (const f of FLOW_FIELDS) {
      if (valueOf(f) === '') {
        document.getElementById(f)?.focus();
        return;
      }
    }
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
    tabindexFor,
    copyTabindex,
    tabindexAfterCopy,
    focusFirstEmpty,
  };
}

export type Generator = ReturnType<typeof createGenerator>;

// Re-export for the options manager to load all sites.
export { OPTIONS_KEY };
export type { Storage };
