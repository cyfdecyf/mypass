<script lang="ts">
  // Lists all stored per-site options and lets the user delete individual sites.
  // Also edits the default options (saved on change). Uses the shared `sites`
  // store for the list; deleting calls straight into storage.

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
  let messageTimer: ReturnType<typeof setTimeout> | null = null;
  let filter = $state('');

  function storage(): Storage {
    return sites.storage;
  }

  async function load() {
    const entries = await storage().allEntries();
    const out: Row[] = [];
    for (const [key, json] of Object.entries(entries)) {
      if (key === OPTIONS_KEY) continue;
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

  // Derived filtered list — re-runs whenever rows or filter change.
  let filtered = $derived(
    filter.trim()
      ? rows.filter((r) => r.site.toLowerCase().includes(filter.trim().toLowerCase()) || r.uname.toLowerCase().includes(filter.trim().toLowerCase()))
      : rows,
  );

  async function confirmDelete(site: string) {
    await sites.remove(site);
    pendingDelete = null;
    flash(`已移除 ${site}`);
    await load();
  }

  async function saveDefaults() {
    await gen.saveDefaults();
    flash('默认选项已保存');
  }

  function flash(msg: string) {
    message = msg;
    if (messageTimer) clearTimeout(messageTimer);
    messageTimer = setTimeout(() => (message = ''), 2200);
  }

  $effect(() => {
    void sites.load();
    void load();
  });
</script>

<div class="w-full max-w-2xl mx-auto px-4 py-4 space-y-5">
  <!-- Default options card -->
  <section class="glass rounded-2xl p-4 space-y-3">
    <div class="flex items-center gap-2">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-ink-dim"><circle cx="12" cy="12" r="3"/><path d="M12 1v6m0 10v6m11-11h-6M7 12H1m17.4-7.4-4.2 4.2m-6.4 6.4-4.2 4.2m0-14.8 4.2 4.2m6.4 6.4 4.2 4.2"/></svg>
      <h2 class="text-sm font-semibold accent-text">默认选项</h2>
    </div>
    <p class="text-xs text-ink-faint -mt-1">应用于没有保存过选项的新站点。</p>
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <label class="space-y-1">
        <span class="text-[11px] font-medium uppercase tracking-wider text-ink-faint">Symbols</span>
        <select class="field" bind:value={gen.numSymbol} onchange={saveDefaults}>
          {#each SYMBOL_RANGE as v}<option value={v}>{v}</option>{/each}
        </select>
      </label>
      <label class="space-y-1">
        <span class="text-[11px] font-medium uppercase tracking-wider text-ink-faint">Length</span>
        <select class="field" bind:value={gen.length} onchange={saveDefaults}>
          {#each LENGTH_RANGE as v}<option value={v}>{v}</option>{/each}
        </select>
      </label>
      <label class="space-y-1">
        <span class="text-[11px] font-medium uppercase tracking-wider text-ink-faint">Generation</span>
        <select class="field" bind:value={gen.generation} onchange={saveDefaults}>
          {#each GENERATION_RANGE as v}<option value={v}>{v}</option>{/each}
        </select>
      </label>
      <label class="space-y-1">
        <span class="text-[11px] font-medium uppercase tracking-wider text-ink-faint">Hashes</span>
        <select class="field" bind:value={gen.hashes} onchange={saveDefaults}>
          {#each HASH_RANGE as v}<option value={v}>2^{v}</option>{/each}
        </select>
      </label>
    </div>
  </section>

  <!-- Saved sites card -->
  <section class="glass rounded-2xl p-4 space-y-3">
    <div class="flex items-center justify-between gap-3 flex-wrap">
      <div class="flex items-center gap-2">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-ink-dim"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
        <h2 class="text-sm font-semibold accent-text">已保存站点</h2>
        <span class="text-xs text-ink-faint">({rows.length})</span>
      </div>
      {#if rows.length > 4}
        <input
          type="text"
          class="field !w-auto !py-1.5 text-xs min-w-[10rem]"
          placeholder="筛选站点…"
          bind:value={filter}
        />
      {/if}
    </div>

    {#if !loaded}
      <p class="text-sm text-ink-faint py-6 text-center">加载中…</p>
    {:else if rows.length === 0}
      <div class="py-8 text-center">
        <p class="text-sm text-ink-dim">还没有保存的站点</p>
        <p class="text-xs text-ink-faint mt-1">生成一次密码就会自动保存该站点的选项。</p>
      </div>
    {:else}
      <div class="overflow-x-auto -mx-1">
        <table class="w-full text-sm">
          <thead>
            <tr class="text-[11px] uppercase tracking-wider text-ink-faint text-left">
              <th class="px-2 py-2 font-medium">站点</th>
              <th class="px-2 py-2 font-medium">用户名</th>
              <th class="px-2 py-2 font-medium text-center">符</th>
              <th class="px-2 py-2 font-medium text-center">长</th>
              <th class="px-2 py-2 font-medium text-center">代</th>
              <th class="px-2 py-2 font-medium text-center">哈希</th>
              <th class="px-2 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {#each filtered as row (row.site)}
              <tr class="border-t hover:bg-surface-2 transition-colors" style="border-color: var(--color-border);">
                <td class="px-2 py-2 font-mono text-xs break-all">{row.site}</td>
                <td class="px-2 py-2 text-xs break-all text-ink-dim">{row.uname || '—'}</td>
                <td class="px-2 py-2 text-center text-xs text-ink-dim">{row.nsym}</td>
                <td class="px-2 py-2 text-center text-xs text-ink-dim">{row.len}</td>
                <td class="px-2 py-2 text-center text-xs text-ink-dim">{row.gen}</td>
                <td class="px-2 py-2 text-center text-xs text-ink-dim">2^{row.hashes}</td>
                <td class="px-2 py-2 text-right whitespace-nowrap">
                  {#if pendingDelete === row.site}
                    <button
                      class="rounded-md accent-fill px-2 py-1 text-xs font-medium text-white hover:opacity-90"
                      onclick={() => confirmDelete(row.site)}
                    >确认</button>
                    <button
                      class="ml-1 rounded-md bg-surface-2 px-2 py-1 text-xs font-medium text-ink-dim border"
                      style="border-color: var(--color-border);"
                      onclick={() => (pendingDelete = null)}
                    >取消</button>
                  {:else}
                    <button
                      class="grid place-items-center w-7 h-7 rounded-md text-ink-faint hover:text-red-500 hover:bg-red-500/15 transition-colors"
                      title="删除"
                      onclick={() => (pendingDelete = row.site)}
                      aria-label="删除 {row.site}"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>

  <!-- Toast -->
  {#if message}
    <div class="fixed bottom-4 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
      <div class="glass rounded-full px-4 py-2 text-xs text-ink shadow-xl">
        {message}
      </div>
    </div>
  {/if}
</div>
