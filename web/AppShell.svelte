<script lang="ts">
  // PWA page shell: header + the generator form + a toggle to reveal the
  // options manager. Keeps the default view focused (just the form) while
  // still giving access to saved-site management.

  import type { Generator } from '../src/ui/generator.svelte';
  import type { Sites } from '../src/ui/sites.svelte';
  import type PasswordForm from '../src/ui/PasswordForm.svelte';
  import type OptionsManager from '../src/ui/OptionsManager.svelte';

  let {
    gen,
    sites,
    PasswordForm: PasswordFormComp,
    OptionsManager: OptionsManagerComp,
  }: {
    gen: Generator;
    sites: Sites;
    PasswordForm: typeof PasswordForm;
    OptionsManager: typeof OptionsManager;
  } = $props();

  let showOptions = $state(false);
</script>

<div class="min-h-screen text-slate-900">
  <header class="text-center py-4">
    <h1 class="text-xl font-semibold">MyPass</h1>
    <p class="text-sm text-slate-500">One passphrase, unique passwords per site.</p>
  </header>

  <PasswordFormComp {gen} {sites} />

  <div class="max-w-sm mx-auto px-4 pb-8">
    <button
      class="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
      onclick={() => (showOptions = !showOptions)}
    >
      {showOptions ? 'Hide' : 'Show'} saved sites & defaults
    </button>
  </div>

  {#if showOptions}
    <OptionsManagerComp {gen} {sites} />
  {/if}
</div>
