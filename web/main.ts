// PWA entry point. Shares the same UI + core as the extension. In the PWA,
// there is no active tab, so we mount the form + a collapsible options section
// in a single page, persisting to localStorage.

import { mount } from 'svelte';
import '../src/ui/app.css';
import PasswordForm from '../src/ui/PasswordForm.svelte';
import OptionsManager from '../src/ui/OptionsManager.svelte';
import AppShell from './AppShell.svelte';
import { createGenerator } from '../src/ui/generator.svelte';
import { createSites } from '../src/ui/sites.svelte';

const appEl = document.getElementById('app')!;
const gen = createGenerator({ persist: true });
const sites = createSites();

async function start() {
  await gen.init();
  mount(AppShell, {
    target: appEl,
    props: { gen, sites, PasswordForm, OptionsManager },
  });
}

void start();
