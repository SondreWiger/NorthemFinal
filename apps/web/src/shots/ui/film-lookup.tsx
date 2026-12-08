'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { filmFacts, findFilms, type Candidate, type Existing } from '@/shots/lookup';

/**
 * "Fill in from Wikidata": search a title, pick the right film, and the
 * credits, year, country and IMDb id are filled into the form below. Also
 * warns when the film is already in Stillroom, so nobody adds it twice.
 */
export function FilmLookup() {
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ candidates: Candidate[]; existing: Existing[]; error?: string } | null>(null);
  const [filled, setFilled] = useState('');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (q.trim().length < 2) { setRes(null); return; }
    const t = setTimeout(async () => { setBusy(true); setRes(await findFilms(q)); setBusy(false); }, 350);
    return () => clearTimeout(t);
  }, [q]);

  const fill = async (c: Candidate) => {
    setBusy(true);
    const r = await filmFacts(c.qid);
    setBusy(false);
    if (!r.facts) { setRes((x) => (x ? { ...x, error: r.error } : x)); return; }
    const form = box.current?.closest('form');
    let n = 0;
    for (const [k, v] of Object.entries(r.facts)) {
      if (!v) continue;
      const el = form?.elements.namedItem(k) as HTMLInputElement | HTMLSelectElement | null;
      if (!el || !('value' in el)) continue;
      if (el instanceof HTMLSelectElement && ![...el.options].some((o) => o.value === v)) continue;
      el.value = v; n++;
    }
    setFilled(`Filled ${n} ${n === 1 ? 'field' : 'fields'} from Wikidata. Check them before you save.`);
    setRes(null); setQ('');
  };

  return (
    <div className="lookup" ref={box}>
      <label>Look the film up<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Start typing a title, e.g. Roma 2018" autoComplete="off" /></label>
      {res ? (
        <div className="lookup-res">
          {res.existing.length ? (
            <div className="lookup-group">
              <span className="label">Already in Stillroom</span>
              {res.existing.map((f) => <Link key={f.id} href={`/films/${f.id}/add`} className="lookup-item">{f.title}{f.year ? ` (${f.year})` : ''}<span className="dim small">Add stills to it</span></Link>)}
            </div>
          ) : null}
          {res.candidates.length ? (
            <div className="lookup-group">
              <span className="label">Fill in from Wikidata</span>
              {res.candidates.map((c) => <button type="button" key={c.qid} className="lookup-item" onClick={() => fill(c)} disabled={busy}>{c.title}<span className="dim small">{c.description}</span></button>)}
            </div>
          ) : !busy && !res.existing.length ? <p className="dim small">{res.error ? `Lookup isn’t available right now (${res.error}). Fill in the form by hand.` : 'Nothing found. Fill in the form by hand.'}</p> : null}
        </div>
      ) : null}
      {busy ? <p className="dim small">Looking…</p> : null}
      {filled ? <div className="notice notice-ok">{filled}</div> : null}
    </div>
  );
}
