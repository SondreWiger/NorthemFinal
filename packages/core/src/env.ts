// One place to read configuration. Public values are inlined by Next at build.

export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
  rootDomain: process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? 'northem.group',
  portalUrl: process.env.NEXT_PUBLIC_PORTAL_URL ?? 'https://portal.northem.group',
  adminUrl: process.env.NEXT_PUBLIC_ADMIN_URL ?? 'https://admin.northem.group',
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://northem.group',
  // Productions casting runs as its own app (the CastingCall repo).
  castingUrl: (process.env.NEXT_PUBLIC_CASTING_URL ?? 'https://casting.prod.northem.group').replace(/\/$/, ''),
  // Spoke Society TV, the Productions action-sports channel (apps/web/app/sstv).
  sstvUrl: (process.env.NEXT_PUBLIC_SSTV_URL ?? 'https://sstv.northem.group').replace(/\/$/, ''),
};

/** True when Supabase is configured. Without it the public sites show demo content. */
export const hasSupabase = Boolean(env.supabaseUrl && env.supabaseAnonKey);

export function serverEnv() {
  return {
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
    orgSlug: process.env.ORG_SLUG ?? 'northem',
    cookieDomain: process.env.COOKIE_DOMAIN || undefined,
    resendKey: process.env.RESEND_API_KEY ?? '',
    mailFrom: process.env.MAIL_FROM ?? 'Northem <hello@northem.group>',
    mailInbox: process.env.MAIL_INBOX ?? '',
    encKey: process.env.CONNECTIONS_ENC_KEY ?? '',
    spsBaseUrl: (process.env.SPS_BASE_URL ?? 'https://screenplaystudio.fun').replace(/\/$/, ''),
    graphiteBaseUrl: (process.env.GRAPHITE_BASE_URL ?? 'https://graphite.cinderra.fun').replace(/\/$/, ''),
  };
}

/** Division site key -> subdomain and division slug in the database. */
export const SITES = {
  landing: { sub: '', division: null, name: 'Northem' },
  prod: { sub: 'prod', division: 'productions', name: 'Northem Productions' },
  dev: { sub: 'dev', division: 'development', name: 'Northem Development' },
  specprod: { sub: 'specprod', division: 'specprod', name: 'Specprod' },
  so: { sub: 'so', division: 'sonorthem', name: 'SoNorthem' },
  // A Productions channel with its own site, not a fifth house.
  sstv: { sub: 'sstv', division: 'sstv', name: 'Spoke Society TV' },
} as const;

export function siteUrl(site: keyof typeof SITES, path = '/'): string {
  const sub = SITES[site].sub;
  const base = env.siteUrl.replace(/\/$/, '');
  if (!sub) return base + path;
  try {
    const u = new URL(base);
    u.hostname = `${sub}.${u.hostname}`;
    return u.origin + path;
  } catch {
    return `https://${sub}.${env.rootDomain}${path}`;
  }
}

export function siteForDivisionSlug(slug: string | null | undefined): keyof typeof SITES {
  for (const [key, s] of Object.entries(SITES)) if (s.division === slug) return key as keyof typeof SITES;
  return 'landing';
}

/**
 * The cookie domain to use on this host, or undefined for a host-only cookie.
 * Shared sign-in only works on the real domain: on *.vercel.app previews or
 * localhost the browser rejects a ".northem.group" cookie, and it always
 * rejects public suffixes such as ".vercel.app".
 */
export function cookieDomainFor(host: string, domain: string | undefined): string | undefined {
  if (!domain) return undefined;
  const bare = domain.trim().replace(/^\./, '').toLowerCase();
  if (!bare.includes('.') || /(^|\.)(vercel\.app|netlify\.app|pages\.dev|localhost)$/.test(bare)) return undefined;
  const h = host.split(':')[0]!.toLowerCase();
  return h === bare || h.endsWith(`.${bare}`) ? `.${bare}` : undefined;
}

// A same-site path to land on after sign-in. Anything that a browser could read as
// another origin ("//x", "/\x", control characters, "/%2F…") falls back to "/".
export function safeNext(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.startsWith('/')) return '/';
  if (/[\\\u0000-\u001f\u007f]/.test(raw) || raw.startsWith('//')) return '/';
  try {
    const u = new URL(raw, 'http://n.invalid');
    if (u.origin !== 'http://n.invalid') return '/';
    return `${u.pathname}${u.search}${u.hash}` || '/';
  } catch { return '/'; }
}
