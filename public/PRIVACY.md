# MyPass Privacy Policy

**Last updated: 2026-07-04**

MyPass is a stateless password generator. It does **not** store your passwords
and it does **not** collect, transmit, or sell any personal data to the
developer or any third party.

## What we collect

**Nothing.** MyPass has no analytics, no telemetry, no advertising, and no
backend server. There is no account and no sign-in.

## What data the extension touches

- **Your passphrase** — typed by you into the popup. It is held **only in
  memory** for the moment needed to generate a password and is **never**
  written to disk, never stored, never transmitted anywhere. When the popup
  closes, it is gone.
- **The active tab's URL** — read locally (via the `activeTab` permission,
  only while the popup is open) solely to pre-fill the "Site" field. The URL is
  not stored or transmitted.
- **Per-site options** (site name, optional username, and the password options
  like length/symbols/generation/hashes) — these are non-secret configuration.
  They are stored locally and, if Chrome sync is enabled in your browser,
  **synced through your own Google account** via `chrome.storage.sync`. Google
  transports this data; MyPass and its developer never see it.

## What is never stored or sent

- Your master passphrase. Never.
- Any generated password. Never.
- Any derived key. Never.

## Why options are not encrypted

Per-site options (including any username you choose to save) are stored in
plaintext by design. Encrypting them with a passphrase-derived key would let an
attacker who exfiltrated the data use it as an oracle to brute-force your
passphrase. Storing them plaintext leaks only non-secret configuration and
provides no help toward guessing your passphrase. For an additional layer you
may enable Chrome's built-in "encrypt synced data" feature.

## Permissions

- `activeTab` — to read the current tab's hostname and pre-fill the site field.
- `storage` — to remember your per-site options locally and (optionally) sync
  them through your Google account.

No `host_permissions`, no `<all_urls>`, no content scripts, no network
requests.

## Changes

Any material change to this policy will be reflected on this page with an
updated date.

## Contact

Open an issue at the project's source repository.
