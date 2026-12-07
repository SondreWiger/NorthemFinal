import type { Query } from './types';
import type { FacetKey } from './vocab';

/** A library link: the current query with some parts changed. Page resets unless set. */
export function libHref(q: Query, patch: Partial<Omit<Query, 'facets'>> & { facets?: Partial<Record<FacetKey, string[]>> } = {}): string {
  const n: Query = { ...q, page: 1, ...patch, facets: { ...q.facets, ...(patch.facets ?? {}) } };
  const p = new URLSearchParams();
  if (n.q) p.set('q', n.q);
  if (n.film) p.set('film', n.film);
  if (n.hue.length) p.set('hue', n.hue.join(','));
  if (n.focal) p.set('focal', n.focal);
  if (n.aspect) p.set('aspect', n.aspect);
  if (n.camera) p.set('camera', n.camera);
  if (n.lens) p.set('lens', n.lens);
  if (n.stock) p.set('stock', n.stock);
  if (n.tag) p.set('tag', n.tag);
  for (const [k, v] of Object.entries(n.facets)) if (v?.length) p.set(k, v.join(','));
  if (n.sort !== 'new') p.set('sort', n.sort);
  if (n.page > 1) p.set('page', String(n.page));
  const s = p.toString();
  return s ? `/?${s}` : '/';
}

export const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export const EMPTY: Query = { q: '', film: '', hue: [], focal: '', aspect: '', camera: '', lens: '', stock: '', tag: '', sort: 'new', page: 1, facets: {} };

/** A library link that filters by one value, from anywhere (shot page chips). */
export function filterHref(patch: Parameters<typeof libHref>[1]) {
  return libHref(EMPTY, patch);
}
