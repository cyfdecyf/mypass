# MyPass

A stateless password generator: **one passphrase → a unique password for every
site.** Nothing sensitive is ever stored — you type your passphrase each time,
and MyPass deterministically derives the same site password on every device.

This is a 2026 rewrite of the original 2014 extension. The crypto algorithm is
unchanged and **byte-for-byte compatible** with the original, so existing users
get identical passwords for the same inputs.

## How it works

For each site, MyPass derives a 512-bit key from your passphrase + salt using
PBKDF2-HMAC-SHA512, then signs the tuple `["OneShallPass v2.0", salt, site,
generation, counter]` with HMAC-SHA512, base64-encodes it, and applies a
validity filter + optional symbol injection. The passphrase and derived keys
are never persisted.

## What's stored

- **Salt** — in `localStorage` (per-device, never synced).
- **Per-site options** (site name, optional username, length/symbols/
  generation/hashes) — in `chrome.storage.sync` (extension) or `localStorage`
  (PWA), so they follow you across Chrome instances.

The passphrase itself is never stored anywhere.

## Project layout

```
src/
  core/     # framework-agnostic crypto + storage (shared by all targets)
  ui/       # shared Svelte 5 components (PasswordForm, OptionsManager)
entrypoints/  # Chrome MV3 extension (popup, options) — built by WXT
web/           # standalone PWA — built by Vite + vite-plugin-pwa
tests/_legacy/golden-vectors.json  # ground-truth vectors from the 2014 code
```

The Chrome extension and the PWA share `src/core` and `src/ui` — the only
difference is the storage backend and the entry shell.

## Develop

Requires Node 20+ and pnpm.

```sh
pnpm install

# Chrome extension (HMR dev server)
pnpm dev

# PWA (Vite dev server)
pnpm dev:web
```

Load the dev extension from `.output/chrome-mv3` via `chrome://extensions`
(developer mode → "Load unpacked").

## Build

```sh
pnpm test        # run backward-compat tests against golden vectors
pnpm build       # extension → .output/chrome-mv3
pnpm test:web    # PWA       → web/dist-web
pnpm zip         # extension .zip for the Chrome Web Store
```

## Backward compatibility

The rewrite must produce identical passwords to the 2014 CryptoJS-based code.
This is locked down by `tests/compat.test.ts`, which asserts byte-equality of
the derived key, the msgpack input, and the final password against
`golden-vectors.json` for several inputs (default options, symbols, higher
generation, higher hash count, UTF-8 passphrase, spaced passphrase). Run
`pnpm test` before any release.

## Security notes

Per-site options are stored in plaintext by design — encrypting them with a
passphrase-derived key would give an attacker who exfiltrated the data an
oracle to brute-force the passphrase. See `public/PRIVACY.md`.

## Safari (future)

Not built today, but WXT supports `wxt build -b safari` and the shared
`src/core` + `src/ui` need no changes for it.

## License

MIT.
