<script lang="ts">
  // Lists all stored per-site options and lets the user delete individual sites.
  // Also shows the default options (editable, saved on change). Uses the shared
  // `sites` store for the list; deleting calls straight into storage.

  import type { Sites } from './sites.svelte';
  import type { Generator } from './generator.svelte';
  import {
    SYMBOL_RANGE,
    LENGTH_RANGE,
    GENERATION_RANGE,
    HASH_RANGE,
  } from './generator.svelte';
  import { OPTIONS_KEY, parseOptions, type Storage } from '../core/storage';

  let { sites, gen }: { sites: Sites; gen: Generator } = $props();

  interface Row {
    site: string;
    uname: string;
    nsym: number;
    len: number;
    gen: number;
    hashes: number;
  }

  let rows = $state<Row[]>([]);
  let loaded = $state(false);
  let pendingDelete = $state<string | null>(null);
  let message = $state('');

  // Read storage through sites (a prop) inside functions so we always read the
  // current value rather than capturing the initial reference.
  function storage(): Storage {
    return sites.storage;
  }

  async function load() {
    const entries = await storage().allEntries();
    const out: Row[] = [];
    for (const [key, json] of Object.entries(entries)) {
      if (key === OPTIONS_KEY) continue; // defaults are shown separately
      const o = parseOptions(json);
      out.push({
        site: key,
        uname: o.uname ?? '',
        nsym: o.nsym,
        len: o.len,
        gen: o.gen,
        hashes: o.hashes,
      });
    }
    out.sort((a, b) => a.site.localeCompare(b.site));
    rows = out;
    loaded = true;
  }

  async function confirmDelete(site: string) {
    await sites.remove(site);
    pendingDelete = null;
    message = `Removed ${site}.`;
    await load();
  }

  async function saveDefaults() {
    await gen.saveDefaults();
    message = 'Default options saved.';
  }

  $effect(() => {
    // Load on mount. (sites.load ensures the datalist is fresh too.)
    void sites.load();
    void load();
  });
</script>

<div class="w-full max-w-2xl mx-auto p-4 space-y-6">
  <!-- Default options -->
  <section class="space-y-3">
    <h2 class="text-lg font-semibold text-slate-800">Default options</h2>
    <p class="text-sm text-slate-500">
      Applied to new sites that have no saved options.
    </p>
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <label class="space-y-1 text-sm">
        <span class="block font-medium text-slate-700">Symbols</span>
        <select class="w-full rounded-md border border-slate-300 px-2 py-2 bg-white" bind:value={gen.numSymbol} onchange={saveDefaults}>
          {#each SYMBOL_RANGE as v}<option value={v}>{v}</option>{/each}
        </select>
      </label>
      <label class="space-y-1 text-sm">
        <span class="block font-medium text-slate-700">Length</span>
        <select class="w-full rounded-md border border-slate-300 px-2 py-2 bg-white" bind:value={gen.length} onchange={saveDefaults}>
          {#each LENGTH_RANGE as v}<option value={v}>{v}</option>{/each}
        </select>
      </label>
      <label class="space-y-1 text-sm">
        <span class="block font-medium text-slate-700">Generation</span>
        <select class="w-full rounded-md border border-slate-300 px-2 py-2 bg-white" bind:value={gen.generation} onchange={saveDefaults}>
          {#each GENERATION_RANGE as v}<option value={v}>{v}</option>{/each}
        </select>
      </label>
      <label class="space-y-1 text-sm">
        <span class="block font-medium text-slate-700">Hashes</span>
        <select class="w-full rounded-md border border-slate-300 px-2 py-2 bg-white" bind:value={gen.hashes} onchange={saveDefaults}>
          {#each HASH_RANGE as v}<option value={v}>2^{v}</option>{/each}
        </select>
      </label>
    </div>
  </section>

  <hr class="border-slate-200" />

  <!-- Saved sites -->
  <section class="space-y-3">
    <h2 class="text-lg font-semibold text-slate-800">Saved sites ({rows.length})</h2>

    {#if !loaded}
      <p class="text-sm text-slate-500">Loading…</p>
    {:else if rows.length === 0}
      <p class="text-sm text-slate-500">No saved sites yet. Generate a password to save options for a site.</p>
    {:else}
      <div class="overflow-x-auto">
        <table class="w-full text-sm border border-slate-200 rounded-md">
          <thead class="bg-slate-100 text-slate-600 text-left">
            <tr>
              <th class="px-3 py-2 font-medium">Site</th>
              <th class="px-3 py-2 font-medium">User name</th>
              <th class="px-3 py-2 font-medium">Sym</th>
              <th class="px-3 py-2 font-medium">Len</th>
              <th class="px-3 py-2 font-medium">Gen</th>
              <th class="px-3 py-2 font-medium">Hash</th>
              <th class="px-3 py-2 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {#each rows as row (row.site)}
              <tr class="border-t border-slate-100">
                <td class="px-3 py-2 font-mono break-all">{row.site}</td>
                <td class="px-3 py-2 break-all">{row.uname}</td>
                <td class="px-3 py-2">{row.nsym}</td>
                <td class="px-3 py-2">{row.len}</td>
                <td class="px-3 py-2">{row.gen}</td>
                <td class="px-3 py-2">2^{row.hashes}</td>
                <td class="px-3 py-2 text-right whitespace-nowrap">
                  {#if pendingDelete === row.site}
                    <button
                      class="rounded-md bg-red-600 px-2 py-1 text-xs font-medium text-white hover:bg-red-700"
                      onclick={() => confirmDelete(row.site)}
                    >Confirm?</button>
                    <button
                      class="ml-1 rounded-md bg-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-300"
                      onclick={() => (pendingDelete = null)}
                    >Cancel</button>
                  {:else}
                    <button
                      class="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
                      onclick={() => (pendingDelete = row.site)}
                    >Delete</button>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}

    {#if message}
      <p class="text-sm text-slate-500">{message}</p>
    {/if}
  </section>
</div>
