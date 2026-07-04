<script lang="ts">
  // The shared password-generator form. Rendered inside the extension popup
  // and the PWA. All behaviour lives in the reactive Generator store; this
  // file is presentation only.

  import { onMount } from 'svelte';
  import type { Generator } from './generator.svelte';
  import type { Sites } from './sites.svelte';
  import {
    SYMBOL_RANGE,
    LENGTH_RANGE,
    GENERATION_RANGE,
    HASH_RANGE,
  } from './generator.svelte';
  import { THEME_CHOICES, THEME_LABELS, type ThemeStore } from './theme.svelte';

  let { gen, sites, theme }: { gen: Generator; sites?: Sites; theme?: ThemeStore } = $props();

  let passphraseInput: HTMLInputElement | undefined = $state();
  let advancedOpen = $state(false);
  let copied = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | null = null;

  function onPassphraseKey(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      gen.togglePassphrase();
      queueMicrotask(() => passphraseInput?.focus());
    }
  }

  function onSiteKey(e: KeyboardEvent) {
    if (e.key === 'Enter') gen.scheduleGenerate(0);
  }

  // Wrap copyPassword so we can show a transient "Copied" state on the button.
  async function copy() {
    await gen.copyPassword();
    copied = true;
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (copied = false), 1400);
  }

  // Focus the first empty input on mount so the user can start typing
  // immediately (e.g. Passphrase if Salt is already saved).
  onMount(() => {
    queueMicrotask(() => gen.focusFirstEmpty());
  });
</script>

<div class="w-full max-w-sm mx-auto px-4 py-4 space-y-4">
  <!-- Brand header — padlock, matching the app icon. -->
  <header class="flex items-center gap-3">
    <div
      class="logo-badge shrink-0 grid place-items-center w-9 h-9 rounded-lg shadow-lg"
    >
      <!-- Padlock: shackle + body in white. -->
      <svg width="17" height="17" viewBox="0 0 24 24" fill="#fff">
        <path fill-rule="evenodd"
              d="M8 11V8a4 4 0 0 1 8 0v3h-2.5V8a1.5 1.5 0 0 0-3 0v3z"/>
        <rect x="6" y="11" width="12" height="9" rx="2"/>
      </svg>
    </div>
    <div class="leading-snug">
      <h1 class="text-base font-semibold accent-text">MyPass</h1>
      <p class="text-xs text-ink-faint">一句口令 · 每站一密码</p>
    </div>
  </header>

  <!-- Inputs card -->
  <section class="glass rounded-2xl p-4 space-y-3">
    <label class="block space-y-1.5">
      <span class="text-[11px] font-medium uppercase tracking-wider text-ink-faint">Salt</span>
      <input
        type="text"
        id="salt"
        class="field"
        placeholder="任意值，建议用邮箱"
        bind:value={gen.salt}
        oninput={gen.onSaltInput}
        tabindex={gen.tabindexFor('salt')}
        autocomplete="off"
      />
    </label>

    <label class="block space-y-1.5">
      <span class="text-[11px] font-medium uppercase tracking-wider text-ink-faint flex items-center justify-between">
        Passphrase
        <button
          type="button"
          class="text-ink-dim hover:text-ink transition-colors"
          title="切换明文显示"
          tabindex={gen.tabindexAfterCopy(2)}
          onclick={gen.togglePassphrase}
        >
          {#if gen.showPassphrase}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
          {:else}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.9 4.24A9.1 9.1 0 0 1 12 4c6.5 0 10 7 10 7a13.2 13.2 0 0 1-1.7 2.7M6.6 6.6A13.2 13.2 0 0 0 2 11s3.5 7 10 7a9.1 9.1 0 0 0 5.4-1.6"/><path d="m2 2 20 20"/></svg>
          {/if}
        </button>
      </span>
      <input
        id="passphrase"
        bind:this={passphraseInput}
        type={gen.showPassphrase ? 'text' : 'password'}
        class="field font-mono"
        placeholder="按 ENTER 切换明文"
        bind:value={gen.passphrase}
        oninput={() => gen.scheduleGenerate()}
        onkeypress={onPassphraseKey}
        tabindex={gen.tabindexFor('passphrase')}
        autocomplete="off"
      />
    </label>

    <label class="block space-y-1.5">
      <span class="text-[11px] font-medium uppercase tracking-wider text-ink-faint">Site</span>
      <input
        type="text"
        id="site"
        class="field"
        placeholder="example.com — 按 ENTER 生成"
        bind:value={gen.site}
        oninput={gen.onSiteInput}
        onchange={gen.onSiteChange}
        onkeypress={onSiteKey}
        tabindex={gen.tabindexFor('site')}
        autocomplete="off"
        list="site-suggestions"
      />
      {#if sites}
        <datalist id="site-suggestions">
          {#each sites.sites as s}<option value={s}></option>{/each}
        </datalist>
      {/if}
    </label>
  </section>

  <!-- Password output card -->
  <section
    class="rounded-2xl p-4 transition-all"
    class:glass={!gen.password}
    class:password-filled={!!gen.password}
  >
    <div class="flex items-center justify-between mb-2">
      <span class="text-[11px] font-medium uppercase tracking-wider text-ink-faint">Password</span>
      {#if gen.generating}
        <span class="text-[11px] text-ink-faint animate-pulse">生成中…</span>
      {/if}
    </div>
    <div class="flex items-center gap-2">
      <div
        class="flex-1 font-mono text-base break-all min-h-[1.5rem]"
        class:text-ink={!!gen.password}
        class:text-ink-faint={!gen.password}
      >
        {gen.password || '—'}
      </div>
      <button
        type="button"
        tabindex={gen.copyTabindex()}
        class={[
          'shrink-0 grid place-items-center w-9 h-9 rounded-lg transition-all',
          'disabled:opacity-30 disabled:cursor-not-allowed enabled:hover:scale-105',
          copied ? 'accent-fill' : 'bg-surface-2',
        ].join(' ')}
        disabled={!gen.password}
        onclick={copy}
        title="复制密码"
        aria-label="复制密码"
      >
        {#if copied}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
        {:else}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-ink-dim"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        {/if}
      </button>
    </div>
    <label class="block mt-3 space-y-1.5">
      <span class="text-[11px] font-medium uppercase tracking-wider text-ink-faint">User name <span class="normal-case opacity-60">(可选)</span></span>
      <input
        type="text"
        class="field"
        placeholder="按站点保存"
        bind:value={gen.username}
        oninput={gen.onUsernameInput}
        tabindex={gen.tabindexAfterCopy(0)}
        autocomplete="off"
      />
    </label>
  </section>

  <!-- Collapsible advanced options -->
  <section class="glass rounded-2xl overflow-hidden">
    <button
      type="button"
      tabindex={gen.tabindexAfterCopy(3)}
      class="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-ink-dim hover:text-ink transition-colors"
      onclick={() => (advancedOpen = !advancedOpen)}
    >
      <span class="flex items-center gap-2">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>
        高级选项
      </span>
      <svg
        width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
        class="transition-transform duration-200"
        class:rotate-180={advancedOpen}
      ><path d="m6 9 6 6 6-6"/></svg>
    </button>

    {#if advancedOpen}
      <div class="px-4 pb-4 pt-1 grid grid-cols-2 gap-3 border-t" style="border-color: var(--color-border);">
        <label class="space-y-1.5">
          <span class="text-[11px] font-medium uppercase tracking-wider text-ink-faint">Symbols</span>
          <select class="field" tabindex={gen.tabindexAfterCopy(4)} bind:value={gen.numSymbol} onchange={gen.onOptionInput}>
            {#each SYMBOL_RANGE as v}<option value={v}>{v}</option>{/each}
          </select>
        </label>
        <label class="space-y-1.5">
          <span class="text-[11px] font-medium uppercase tracking-wider text-ink-faint">Length</span>
          <select class="field" tabindex={gen.tabindexAfterCopy(5)} bind:value={gen.length} onchange={gen.onOptionInput}>
            {#each LENGTH_RANGE as v}<option value={v}>{v}</option>{/each}
          </select>
        </label>
        <label class="space-y-1.5">
          <span class="text-[11px] font-medium uppercase tracking-wider text-ink-faint">Generation</span>
          <select class="field" tabindex={gen.tabindexAfterCopy(6)} bind:value={gen.generation} onchange={gen.onOptionInput}>
            {#each GENERATION_RANGE as v}<option value={v}>{v}</option>{/each}
          </select>
        </label>
        <label class="space-y-1.5">
          <span class="text-[11px] font-medium uppercase tracking-wider text-ink-faint">Hashes</span>
          <select class="field" tabindex={gen.tabindexAfterCopy(7)} bind:value={gen.hashes} onchange={gen.onOptionInput}>
            {#each HASH_RANGE as v}<option value={v}>2^{v}</option>{/each}
          </select>
        </label>

        {#if theme}
          <label class="space-y-1.5 col-span-2">
            <span class="text-[11px] font-medium uppercase tracking-wider text-ink-faint">主题</span>
            <select class="field" tabindex={gen.tabindexAfterCopy(8)} bind:value={theme.choice}>
              {#each THEME_CHOICES as c}<option value={c}>{THEME_LABELS[c]}</option>{/each}
            </select>
          </label>
        {/if}
      </div>
    {/if}
  </section>

  <!-- Status line -->
  {#if gen.note}
    <p class="text-center text-xs text-ink-faint">{gen.note}</p>
  {/if}
</div>

<style>
  /* Logo badge: scheme-aware gradient (deeper on dark, slightly lifted on light). */
  .logo-badge {
    background: linear-gradient(180deg, var(--logo-from) 0%, var(--logo-to) 100%);
    box-shadow: 0 8px 24px -8px var(--logo-shadow);
  }

  /* When a password is present, give the card a subtle accent glow border. */
  :global(.password-filled) {
    background: var(--pw-glow-bg);
    border: 1px solid var(--pw-glow-border);
    backdrop-filter: blur(14px) saturate(160%);
    -webkit-backdrop-filter: blur(14px) saturate(160%);
    box-shadow: 0 12px 40px -12px var(--pw-glow-shadow), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  }
</style>
