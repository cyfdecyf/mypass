<script lang="ts">
  // The shared password-generator form. Rendered inside the extension popup
  // (≈320px wide) and the PWA (responsive). All behaviour lives in the
  // reactive Generator store; this file is presentation only.

  import type { Generator } from './generator.svelte';
  import type { Sites } from './sites.svelte';
  import {
    SYMBOL_RANGE,
    LENGTH_RANGE,
    GENERATION_RANGE,
    HASH_RANGE,
  } from './generator.svelte';

  let { gen, sites }: { gen: Generator; sites?: Sites } = $props();

  let passphraseInput: HTMLInputElement | undefined = $state();

  function onPassphraseKey(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      gen.togglePassphrase();
      // Re-focus after the input type is swapped.
      queueMicrotask(() => passphraseInput?.focus());
    }
  }

  function onSiteKey(e: KeyboardEvent) {
    if (e.key === 'Enter') gen.scheduleGenerate(0);
  }
</script>

<form
  class="w-full max-w-sm mx-auto p-4 space-y-3"
  onsubmit={(e) => e.preventDefault()}
>
  <div class="space-y-1">
    <label class="block text-sm font-medium text-slate-700" for="salt">Salt</label>
    <input
      id="salt"
      type="text"
      class="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:ring-1 focus:ring-slate-500 outline-none"
      placeholder="Anything you like"
      bind:value={gen.salt}
      oninput={gen.onSaltInput}
      autocomplete="off"
    />
  </div>

  <div class="space-y-1">
    <label class="block text-sm font-medium text-slate-700" for="passphrase">Passphrase</label>
    <input
      id="passphrase"
      bind:this={passphraseInput}
      type={gen.showPassphrase ? 'text' : 'password'}
      class="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono focus:border-slate-500 focus:ring-1 focus:ring-slate-500 outline-none"
      placeholder="Press ENTER to toggle plain text"
      bind:value={gen.passphrase}
      oninput={() => gen.scheduleGenerate()}
      onkeypress={onPassphraseKey}
      autocomplete="off"
    />
  </div>

  <hr class="border-slate-200" />

  <div class="space-y-1">
    <label class="block text-sm font-medium text-slate-700" for="site">Site</label>
    <input
      id="site"
      type="text"
      class="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:ring-1 focus:ring-slate-500 outline-none"
      placeholder="example.com — press ENTER to generate"
      bind:value={gen.site}
      oninput={gen.onSiteInput}
      onchange={gen.onSiteChange}
      onkeypress={onSiteKey}
      autocomplete="off"
      list="site-suggestions"
    />
    {#if sites}
      <datalist id="site-suggestions">
        {#each sites.sites as s}<option value={s}></option>{/each}
      </datalist>
    {/if}
  </div>

  <div class="space-y-1">
    <label class="block text-sm font-medium text-slate-700" for="passwd">Password</label>
    <div class="flex gap-2">
      <input
        id="passwd"
        type="text"
        readonly
        class="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm font-mono bg-slate-100 cursor-default"
        placeholder="—"
        value={gen.password}
        onclick={(e) => (e.currentTarget as HTMLInputElement).select()}
      />
      <button
        type="button"
        class="rounded-md bg-slate-700 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-40"
        disabled={!gen.password}
        onclick={gen.copyPassword}
      >
        Copy
      </button>
    </div>
  </div>

  <hr class="border-slate-200" />

  <div class="space-y-1">
    <label class="block text-sm font-medium text-slate-700" for="username">User name</label>
    <input
      id="username"
      type="text"
      class="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:ring-1 focus:ring-slate-500 outline-none"
      placeholder="Optional — saved per site"
      bind:value={gen.username}
      oninput={gen.onUsernameInput}
      autocomplete="off"
    />
  </div>

  <div class="grid grid-cols-2 gap-3">
    <div class="space-y-1">
      <label class="block text-sm font-medium text-slate-700" for="num_symbol">Symbols</label>
      <select
        id="num_symbol"
        class="w-full rounded-md border border-slate-300 px-2 py-2 text-sm bg-white"
        bind:value={gen.numSymbol}
        onchange={gen.onOptionInput}
      >
        {#each SYMBOL_RANGE as v}<option value={v}>{v}</option>{/each}
      </select>
    </div>

    <div class="space-y-1">
      <label class="block text-sm font-medium text-slate-700" for="length">Length</label>
      <select
        id="length"
        class="w-full rounded-md border border-slate-300 px-2 py-2 text-sm bg-white"
        bind:value={gen.length}
        onchange={gen.onOptionInput}
      >
        {#each LENGTH_RANGE as v}<option value={v}>{v}</option>{/each}
      </select>
    </div>

    <div class="space-y-1">
      <label class="block text-sm font-medium text-slate-700" for="generation">Generation</label>
      <select
        id="generation"
        class="w-full rounded-md border border-slate-300 px-2 py-2 text-sm bg-white"
        bind:value={gen.generation}
        onchange={gen.onOptionInput}
      >
        {#each GENERATION_RANGE as v}<option value={v}>{v}</option>{/each}
      </select>
    </div>

    <div class="space-y-1">
      <label class="block text-sm font-medium text-slate-700" for="hashes">Hashes</label>
      <select
        id="hashes"
        class="w-full rounded-md border border-slate-300 px-2 py-2 text-sm bg-white"
        bind:value={gen.hashes}
        onchange={gen.onOptionInput}
      >
        {#each HASH_RANGE as v}<option value={v}>2^{v}</option>{/each}
      </select>
    </div>
  </div>

  {#if gen.note}
    <p class="text-center text-sm text-slate-500 pt-1">{gen.note}</p>
  {/if}
</form>
