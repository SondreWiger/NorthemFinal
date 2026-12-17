import { env } from './env';
import { isDemo } from './queries';

/**
 * What Northem Productions is casting right now, read from the casting app
 * (the CastingCall repo, casting.prod.northem.group, GET /api/open-roles).
 * The casting app owns roles, applications and self-tapes; the sites and the
 * portal only show the list and link across. Never throws: if casting can't
 * be reached the list is empty and the pages still render.
 */

export interface CastingRole { id: string; title: string; brief: string | null; start_date: string | null; end_date: string | null }
export interface CastingProduction { id: string; name: string; logline: string | null; start_date: string | null; end_date: string | null; url: string; roles: CastingRole[] }
export interface CastingFeed { apply_url: string; casting_url: string; productions: CastingProduction[] }

const empty = (): CastingFeed => ({ apply_url: `${env.castingUrl}/apply`, casting_url: `${env.castingUrl}/casting`, productions: [] });

const DEMO: CastingProduction[] = [
  { id: 'demo-c1', name: 'Nattevakt', logline: 'The people who keep a city running while it sleeps.', start_date: null, end_date: null, url: `${env.castingUrl}/casting`,
    roles: [{ id: 'r1', title: 'Night-shift baker', brief: 'A real baker, any age. You don’t need to have acted.', start_date: null, end_date: null },
      { id: 'r2', title: 'Tram driver', brief: 'Someone who knows the last line home by heart.', start_date: null, end_date: null }] },
  { id: 'demo-c2', name: 'Real people, real jobs', logline: 'A documentary series about work nobody notices.', start_date: null, end_date: null, url: `${env.castingUrl}/casting`,
    roles: [{ id: 'r3', title: 'You, at work', brief: 'Tell us what you do.', start_date: null, end_date: null }] },
];

// When the casting app is slow or down, a failed fetch isn't cached by Next,
// so every page that shows casting would wait out the timeout again. Remember
// the last good feed and back off for a minute after a failure instead.
let lastGood: CastingFeed | null = null;
let failedAt = 0;

export async function getCasting(): Promise<CastingFeed> {
  if (isDemo) return { ...empty(), productions: DEMO };
  if (Date.now() - failedAt < 60_000) return lastGood ?? empty();
  try {
    const res = await fetch(`${env.castingUrl}/api/open-roles`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(2500) } as RequestInit);
    if (!res.ok) throw new Error(String(res.status));
    const j = (await res.json()) as Partial<CastingFeed>;
    lastGood = { ...empty(), ...j, productions: Array.isArray(j.productions) ? j.productions.filter((p) => p && Array.isArray(p.roles)) : [] };
    return lastGood;
  } catch {
    failedAt = Date.now();
    return lastGood ?? empty();
  }
}

/** The open production in the casting app that matches a project, by title. */
export function castingFor(feed: CastingFeed, title: string): CastingProduction | null {
  const k = title.trim().toLowerCase();
  return feed.productions.find((p) => p.name.trim().toLowerCase() === k && p.roles.length) ?? null;
}

export const roleCount = (feed: CastingFeed) => feed.productions.reduce((n, p) => n + p.roles.length, 0);
