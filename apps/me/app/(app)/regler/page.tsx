import type { Metadata } from 'next';
import { base, reports } from '@/data';
import { RULES } from '@/content';
import { monday, pretty } from '@/time';
import { saveReport } from '@/actions';

export const metadata: Metadata = { title: 'Regler' };

const FIELDS = [['sleep', 'Søvn'], ['training', 'Trening'], ['school', 'Skole'], ['relationship', 'Kjæresten'], ['motivation', 'Motivasjon']] as const;

export default async function Rules() {
  const { now } = await base();
  const list = await reports();
  const week = monday(now.day);
  const cur = list.find((r) => r.week === week);
  return (
    <main>
      <section className="sect" style={{ marginTop: 14 }}>
        <h2>Operativsystemet <span className="mono">ikke forslag</span></h2>
        <div className="rules">
          {RULES.map((g) => (
            <article key={g.n} className="rule">
              <header><div className="huge">{String(g.n).padStart(2, '0')}</div><div><b>{g.title}</b><span className="pill">{g.tag}</span></div></header>
              <ol>{g.rules.map((r, i) => <li key={i}><span className="mono">{g.n}.{i + 1}</span><span>{r}</span></li>)}</ol>
            </article>
          ))}
        </div>
        <p className="muted" style={{ marginTop: 14, fontWeight: 700 }}>Ikke diskuter reglene med deg selv når du er sliten. Da følger du dem bare.</p>
      </section>

      <section className="sect grid g2" id="rapport">
        <form action={saveReport} className="card">
          <h2><span>Søndagsrapport</span><span className="dim">uke fra {pretty(week)}</span></h2>
          <input type="hidden" name="week" value={week} />
          <div className="stack" style={{ gap: 14 }}>
            {FIELDS.map(([k, l]) => (
              <div key={k}>
                <span className="mono dim">{l} 1–10</span>
                <div className="scale" style={{ marginTop: 6 }}>
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <label key={n}><input type="radio" name={k} value={n} defaultChecked={cur?.[k] === n} />{n}</label>
                  ))}
                </div>
              </div>
            ))}
            <label>Kort status, ærlig<textarea name="note" rows={4} defaultValue={cur?.note ?? ''} placeholder="Hva gikk bra, hva sprakk, hva er neste ene ting?" /></label>
            <button className="btn btn-goal">{cur ? 'Oppdater rapporten' : 'Send rapporten'}</button>
          </div>
        </form>
        <div className="card">
          <h2><span>Tidligere uker</span></h2>
          <div className="list">
            {list.length ? list.map((r) => (
              <div key={r.week}>
                <div className="grow"><b>Uke fra {pretty(r.week)}</b>{r.note ? <div className="muted" style={{ fontSize: 13 }}>{r.note}</div> : null}</div>
                <span className="mono dim" title="Søvn · trening · skole · kjæresten · motivasjon">{FIELDS.map(([k]) => r[k] ?? '–').join(' · ')}</span>
              </div>
            )) : <p className="dim">Ingen rapporter ennå. Den første kommer på søndag.</p>}
          </div>
        </div>
      </section>
    </main>
  );
}
