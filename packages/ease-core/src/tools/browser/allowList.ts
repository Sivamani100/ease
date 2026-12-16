export interface AllowListConfig { allowed: string[] }

export const DEFAULT_ALLOWED_HOSTS = ['localhost', '127.0.0.1', '[::1]', '::1'];

/** Normalizes a URL host (strips port) for comparison. Pure. */
export function hostOf(url: string): string | null {
  try {
    const u = new URL(url.includes('://') ? url : `http://${url}`);
    return u.hostname.toLowerCase();      // .hostname strips the port
  } catch {
    return null;
  }
}

/** Classifies a URL against the allow-list. Total: always allow or deny-with-error. Pure. */
export function checkDomain(
  url: string,
  cfg: AllowListConfig = { allowed: DEFAULT_ALLOWED_HOSTS }
): { ok: true; host: string } | { ok: false; host: string | null; reason: string; action: string } {
  const host = hostOf(url);
  if (!host) return { ok: false, host: null, reason: 'invalid URL', action: 'Provide a full URL such as http://localhost:3000.' };

  const entries = new Set([
    ...DEFAULT_ALLOWED_HOSTS.map((h) => h.toLowerCase()),
    ...cfg.allowed.map((h) => h.toLowerCase())
  ]);

  if (entries.has(host)) return { ok: true, host };

  return {
    ok: false,
    host,
    reason: `Domain '${host}' is not in the allow-list.`,
    action: 'Open Settings > Browser > Allowed Domains to add it.'
  };
}
