'use server';
import { session } from './data';

/**
 * Film lookup for the new-film form, from Wikidata (open data, no key). We
 * search, keep results that describe a film or series, and read credits from
 * the item's statements. Also tells you when the film is already in Stillroom.
 */

const UA = 'Stillroom/1.0 (https://sd.northem.group; hello@northem.group)';
const API = 'https://www.wikidata.org/w/api.php';

export type Candidate = { qid: string; title: string; description: string };
export type Existing = { id: string; title: string; year: number | null };
export type FilmFacts = Partial<Record<'title' | 'year' | 'kind' | 'director' | 'cinematographer' | 'production_designer' | 'costume_designer' | 'editor' | 'studio' | 'country' | 'imdb_id' | 'genres', string>>;

async function wd(params: Record<string, string>) {
  const u = new URL(API);
  for (const [k, v] of Object.entries({ format: 'json', origin: '*', ...params })) u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(8000), next: { revalidate: 86400 } });
  if (!r.ok) throw new Error(`Wikidata answered ${r.status}`);
  return r.json();
}

const FILMISH = /\b(film|movie|series|miniseries|documentary|music video|commercial|short|anime|sitcom|drama)\b/i;

export async function findFilms(q: string): Promise<{ candidates: Candidate[]; existing: Existing[]; error?: string }> {
  const { db } = await session();
  const query = q.trim().slice(0, 120);
  if (query.length < 2) return { candidates: [], existing: [] };
  const existing: Existing[] = [];
  if (db) {
    const words = query.replace(/[%_,()]/g, ' ').trim();
    const { data } = await db.from('sd_films').select('id, title, year').ilike('title', `%${words}%`).limit(5);
    existing.push(...((data ?? []) as Existing[]));
  }
  try {
    const j = await wd({ action: 'wbsearchentities', search: query, language: 'en', uselang: 'en', type: 'item', limit: '15' });
    const candidates = ((j.search ?? []) as { id: string; label?: string; description?: string }[])
      .filter((x) => FILMISH.test(x.description ?? ''))
      .slice(0, 8)
      .map((x) => ({ qid: x.id, title: x.label ?? query, description: x.description ?? '' }));
    return { candidates, existing };
  } catch (e) {
    return { candidates: [], existing, error: e instanceof Error ? e.message : 'Lookup failed' };
  }
}

type Claim = { mainsnak?: { datavalue?: { value?: unknown } } };
const ids = (claims: Record<string, Claim[]>, p: string) => (claims[p] ?? []).map((c) => (c.mainsnak?.datavalue?.value as { id?: string } | undefined)?.id).filter((x): x is string => Boolean(x));
const str = (claims: Record<string, Claim[]>, p: string) => (claims[p] ?? []).map((c) => c.mainsnak?.datavalue?.value).find((v): v is string => typeof v === 'string');

export async function filmFacts(qid: string): Promise<{ facts?: FilmFacts; error?: string }> {
  await session();
  if (!/^Q\d{1,12}$/.test(qid)) return { error: 'Unknown item.' };
  try {
    const j = await wd({ action: 'wbgetentities', ids: qid, props: 'labels|claims|descriptions', languages: 'en' });
    const e = j.entities?.[qid];
    if (!e) return { error: 'Not found.' };
    const claims = (e.claims ?? {}) as Record<string, Claim[]>;
    const want: Record<string, string[]> = {
      director: ids(claims, 'P57').slice(0, 3), cinematographer: ids(claims, 'P344').slice(0, 3), production_designer: ids(claims, 'P2554').slice(0, 2),
      costume_designer: ids(claims, 'P2515').slice(0, 2), editor: ids(claims, 'P1040').slice(0, 2), studio: ids(claims, 'P272').slice(0, 2),
      country: ids(claims, 'P495').slice(0, 1), genres: ids(claims, 'P136').slice(0, 5),
    };
    const all = [...new Set(Object.values(want).flat())].slice(0, 50);
    const labels = new Map<string, string>();
    if (all.length) {
      const l = await wd({ action: 'wbgetentities', ids: all.join('|'), props: 'labels', languages: 'en' });
      for (const [id, v] of Object.entries((l.entities ?? {}) as Record<string, { labels?: { en?: { value: string } } }>)) if (v.labels?.en) labels.set(id, v.labels.en.value);
    }
    const names = (k: string) => want[k]!.map((id) => labels.get(id)).filter(Boolean).join(', ') || undefined;
    const date = (claims.P577 ?? []).map((c) => (c.mainsnak?.datavalue?.value as { time?: string } | undefined)?.time).find(Boolean);
    const desc = (e.descriptions?.en?.value as string | undefined) ?? '';
    const kind = /series|miniseries|sitcom/i.test(desc) ? 'series' : /documentary/i.test(desc) ? 'documentary' : /short/i.test(desc) ? 'short' : /music video/i.test(desc) ? 'music_video' : /commercial|advert/i.test(desc) ? 'commercial' : 'feature';
    const imdb = str(claims, 'P345');
    const facts: FilmFacts = {
      title: e.labels?.en?.value, year: date ? String(Number(date.slice(1, 5))) : undefined, kind,
      director: names('director'), cinematographer: names('cinematographer'), production_designer: names('production_designer'),
      costume_designer: names('costume_designer'), editor: names('editor'), studio: names('studio'), country: names('country'),
      genres: names('genres')?.replace(/ film/g, ''), imdb_id: imdb && /^tt\d{5,10}$/.test(imdb) ? imdb : undefined,
    };
    return { facts };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Lookup failed' };
  }
}
