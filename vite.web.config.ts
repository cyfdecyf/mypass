import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// Separate Vite config for the standalone PWA build. It reuses src/core and
// src/ui (the same modules the extension uses) but produces a plain web app
// with offline support via a service worker.
export default defineConfig({
  plugins: [
    tailwindcss(),
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'MyPass',
        short_name: 'MyPass',
        description: 'Generate different passwords for different sites with a single passphrase.',
        theme_color: '#0f172a',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          // iOS: a non-maskable icon for the home screen.
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
      },
    }),
  ],
  build: {
    outDir: 'dist-web',
    emptyOutDir: true,
  },
  root: 'web',
  // Share the root public/ folder (icons) with the web build.
  publicDir: '../public',
  // Resolve web/ imports (main.ts, AppShell) and the shared src/ from the repo root.
  resolve: {
    alias: {
      '/src': new URL('./src', import.meta.url).pathname,
    },
  },
});
