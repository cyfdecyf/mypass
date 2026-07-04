// Popup entry point. Reads the active tab's URL (via activeTab), seeds the site
// field, and mounts the shared PasswordForm.

import { mount } from 'svelte';
import '../../src/ui/app.css';
import PasswordForm from '../../src/ui/PasswordForm.svelte';
import { createGenerator } from '../../src/ui/generator.svelte';
import { createSites } from '../../src/ui/sites.svelte';
import { initTheme, createThemeStore } from '../../src/ui/theme.svelte';
import { parseSite } from '../../src/core/domain';

// Apply the saved theme before mounting to avoid a flash of the wrong scheme.
initTheme();

const appEl = document.getElementById('app')!;
const gen = createGenerator({ persist: true });
const sites = createSites();
const theme = createThemeStore();

async function seedSiteFromActiveTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.url) {
      const site = parseSite(tab.url);
      if (site) gen.site = site;
    }
  } catch {
    // activeTab not granted (e.g. no tab focus) — leave the field blank.
  }
}

async function start() {
  await gen.init();
  await seedSiteFromActiveTab();
  if (gen.site) await gen.onSiteChange();
  mount(PasswordForm, { target: appEl, props: { gen, sites, theme } });
}

void start();
