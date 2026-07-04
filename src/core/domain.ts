// URL → registrable-domain parsing, ported verbatim from legacy util.coffee.
// Behaviour must match the old extension so the auto-filled site field is
// unchanged for any given tab URL.

const TOP_LEVEL_DOMAINS = new Set<string>([
  'net', 'org', 'edu', 'com', 'ac', 'co',
]);

function hostIsIp(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4) return false;
  for (const pt of parts) {
    if (pt.length === 0 || pt.length > 3) return false;
    const n = Number(pt);
    if (Number.isNaN(n) || n < 0 || n > 255) return false;
  }
  return true;
}

function parseHostname(url: string): string {
  // Use the browser's own anchor parser; works in extension popups, the
  // options page, and the PWA alike.
  const a = document.createElement('a');
  a.href = url;
  return a.hostname;
}

/** Reduce a full hostname to its registrable domain (e.g. a.b.example.com → example.com). */
export function host2domain(host: string): string {
  if (hostIsIp(host)) return ''; // an IP has no registrable domain
  const lastDot = host.lastIndexOf('.');
  if (lastDot === -1) return ''; // a bare hostname has no domain

  const parts = host.split('.');
  const n = parts.length;
  if (n > 2 && TOP_LEVEL_DOMAINS.has(parts[n - 2]!)) {
    return parts.slice(n - 3, n).join('.');
  }
  return parts.slice(n - 2, n).join('.');
}

/** Map a tab URL to a site name. Returns '' for chrome:// and file:// URLs. */
export function parseSite(url: string): string {
  if (url.startsWith('chrome://') || url.startsWith('file://')) return '';
  return host2domain(parseHostname(url));
}
