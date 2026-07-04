<script lang="ts">
  // PWA page shell. The PasswordForm already carries the brand header, so the
  // shell only adds a way to reveal the saved-sites manager below it.

  import type { Generator } from '../src/ui/generator.svelte';
  import type { Sites } from '../src/ui/sites.svelte';
  import type { ThemeStore } from '../src/ui/theme.svelte';
  import type PasswordForm from '../src/ui/PasswordForm.svelte';
  import type OptionsManager from '../src/ui/OptionsManager.svelte';

  let {
    gen,
    sites,
    theme,
    PasswordForm: PasswordFormComp,
    OptionsManager: OptionsManagerComp,
  }: {
    gen: Generator;
    sites: Sites;
    theme?: ThemeStore;
    PasswordForm: typeof PasswordForm;
    OptionsManager: typeof OptionsManager;
  } = $props();

  let showOptions = $state(false);
</script>

<div class="min-h-screen pb-10">
  <PasswordFormComp {gen} {sites} {theme} />

  <div class="max-w-sm mx-auto px-4 mt-1">
    <button
      class="w-full flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium text-ink-dim
             bg-surface border hover:bg-surface-2 hover:text-ink transition-colors"
      style="border-color: var(--color-border);"
      onclick={() => (showOptions = !showOptions)}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
      {showOptions ? '隐藏已保存站点与默认选项' : '管理已保存站点与默认选项'}
    </button>
  </div>

  {#if showOptions}
    <OptionsManagerComp {gen} {sites} />
  {/if}
</div>
