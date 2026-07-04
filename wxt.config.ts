import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// WXT builds the Chrome extension (entrypoints/ dir).
// Safari is intentionally not targeted now, but WXT supports it later via
// `wxt build -b safari` without code changes to src/core or src/ui.
export default defineConfig({
  modules: ['@wxt-dev/module-svelte'],
  manifest: {
    name: 'MyPass',
    description: 'Generate different passwords for different sites with a single passphrase.',
    version: '2.0.0',
    // activeTab: read the active tab's URL only while the popup is open.
    // storage: chrome.storage.sync for per-site options.
    permissions: ['activeTab', 'storage'],
    icons: {
      '16': 'icon-16.png',
      '32': 'icon-32.png',
      '48': 'icon-128.png',
      '128': 'icon-128.png',
    },
    action: {
      default_icon: {
        '16': 'icon-16.png',
        '32': 'icon-32.png',
      },
      default_title: 'MyPass',
    },
    options_ui: {
      page: 'options.html',
      open_in_tab: true,
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
