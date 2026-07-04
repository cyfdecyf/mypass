// Options page entry point. Mounts the shared OptionsManager, which lists all
// saved sites and edits the default options.

import { mount } from 'svelte';
import '../../src/ui/app.css';
import OptionsManager from '../../src/ui/OptionsManager.svelte';
import { createGenerator } from '../../src/ui/generator.svelte';
import { createSites } from '../../src/ui/sites.svelte';
import { initTheme } from '../../src/ui/theme.svelte';

// Apply the saved theme before mounting to avoid a flash of the wrong scheme.
initTheme();

const appEl = document.getElementById('app')!;
const gen = createGenerator({ persist: true });
const sites = createSites();

async function start() {
  await gen.init();
  mount(OptionsManager, { target: appEl, props: { gen, sites } });
}

void start();
