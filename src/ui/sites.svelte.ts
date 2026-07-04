// Reactive list of saved site names, for the <datalist> autocomplete in the
// password form and for the options-manager table. Loaded once on init and
// refreshed after saves/removes.

import { openStorage, OPTIONS_KEY, type Storage } from '../core/storage';

export function createSites() {
  const storage: Storage = openStorage();

  let sites = $state<string[]>([]);
  let loaded = $state(false);

  async function load() {
    const all = await storage.allSites();
    sites = all.sort((a, b) => a.localeCompare(b));
    loaded = true;
  }

  async function refresh() {
    await load();
  }

  async function remove(site: string) {
    await storage.remove(site);
    await load();
  }

  return {
    get sites() { return sites; },
    get loaded() { return loaded; },
    load,
    refresh,
    remove,
    storage,
  };
}

export type Sites = ReturnType<typeof createSites>;

export { OPTIONS_KEY };
