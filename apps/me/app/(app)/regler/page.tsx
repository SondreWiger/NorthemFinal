import type { Metadata } from 'next';
import { base, dayLog, reports, sessions, weekStatus } from '@/data';
import { RULES } from '@/content';
import { addDays, monday, pretty } from '@/time';
import { saveReport } from '@/actions';

export const metadata: Metadata = { title: 'Regler' };

const FIELDS = [['sleep', 'Søvn'], ['training', 'Trening'], ['school', 'Skole'], ['relationship', 'Kjæresten'], ['motivation', 'Motivasjon']] as const;
type Live = { ok: boolean | null; text: string };
// In bed by 23:15. Anything after midnight is late too, so only 18:00-23:15 counts.
const bedOk = (t: string | null) => { const v = t?.slice(0, 5); return !v || (v >= '18:00' && v <= '23:15'); };

export default async function Rules() {
  const { now } = await base();
  const week = monday(now.day);
  const [list, today, ses] = await Promise.all([reports(), dayLog(now.day), sessions(week, addDays(week, 6))]);
  const cur = list.find((r) => r.week === week);
  const wk = weekStatus(ses, now.day);
  const weekday = now.weekday < 5;

  // What the numbers say right now, next to the rule it belongs to.
  const live: Record<number, Live> = {
    1: today?.bed_at || today?.up_at
      ? { ok: bedOk(today.bed_at) && (!today.up_at || today.up_at.slice(0, 5) <= '07:15'), text: `I seng ${today.bed_at?.slice(0, 5) ?? '–'} · opp ${today.up_at?.slice(0, 5) ?? '–'}` }
      : { ok: null, text: 'Ikke logget i dag' },
    2: weekday
      ? { ok: (today?.school_min ?? 0) >= 120, text: `${today?.school_min ?? 0} av 120 min i dag` }
      : { ok: null, text: 'Helg' },
    3: { ok: wk.days >= 5 && wk.runs >= 3 && wk.strength >= 2, text: `${wk.days}/5 dager · ${wk.runs}/3 løp · ${wk.strength}/2 styrke` },
    7: cur ? { ok: true, text: 'Rapport levert denne uka' } : now.weekday === 6 ? { ok: false, text: 'Skriv rapporten i dag' } : { ok: null, text: 'Neste rapport: søndag' },
  };

  return (
    <main className="rl">
      <section className="rl-hero">
        <span className="mono dim">Operativsystem v1 · 7 regler · gjelder de neste månedene</span>
        <h1 className="huge">Ikke<br />forslag<i>.</i></h1>
        <p>Dette er operativsystemet ditt. Du skal ikke diskutere det med deg selv når du er sliten eller umotivert. Da skal du bare følge det.</p>
        <nav className="rl-index" aria-label="Regler">
          {RULES.map((g) => <a key={g.n} href={`#r${g.n}`}><b>{String(g.n).padStart(2, '0')}</b><span>{g.title}</span></a>)}
        </nav>
      </section>

      {RULES.map((g) => {
        const l = live[g.n];
        return (
          <section key={g.n} id={`r${g.n}`} className="rg">
            <div className="rg-side">
              <div className="rg-num">{String(g.n).padStart(2, '0')}</div>
              <h2>{g.title}</h2>
              <span className="pill goal">{g.tag}</span>
              <div className="rg-stats">{g.stats.map(([v, k]) => <div key={k}><b>{v}</b><span className="mono">{k}</span></div>)}</div>
              {l ? <div className={`rg-live ${l.ok === true ? 'ok' : l.ok === false ? 'bad' : ''}`}><i />{l.text}</div> : null}
            </div>
            <ol className="rg-rules">
              {g.rules.map((r, i) => <li key={i}><span className="mono">{g.n}.{i + 1}</span><p>{r}</p></li>)}
            </ol>
          </section>
        );
      })}

      <section className="rl-report" id="rapport">
        <div className="rl-report-head">
          <span className="mono">Regel 7 · uke fra {pretty(week)}</span>
          <h2 className="huge">Søndags&shy;rapport</h2>
          <p>Kort og ærlig. Ingen pynting av hvor mye du faktisk har gjort.</p>
        </div>
        <form action={saveReport} className="stack" style={{ gap: 16 }}>
          <input type="hidden" name="week" value={week} />
          {FIELDS.map(([k, l]) => (
            <div key={k} className="rl-scale-row">
              <span className="mono">{l}</span>
              <div className="scale">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <label key={n}><input type="radio" name={k} value={n} defaultChecked={cur?.[k] === n} />{n}</label>
                ))}
              </div>
            </div>
          ))}
          <label>Status<textarea name="note" rows={4} defaultValue={cur?.note ?? ''} placeholder="Hva gikk bra, hva sprakk, hva er den neste ene tingen?" /></label>
          <button className="btn btn-white">{cur ? 'Oppdater rapporten' : 'Send rapporten'}</button>
        </form>
      </section>

      <section className="sect">
        <h2>Tidligere uker <span className="mono">søvn · trening · skole · kjæresten · motivasjon</span></h2>
        {list.length ? (
          <div className="rl-hist">
            {list.map((r) => (
              <div key={r.week} className="rl-week">
                <span className="mono dim">{pretty(r.week)}</span>
                <div className="rl-bars">{FIELDS.map(([k, l]) => <div key={k} title={`${l}: ${r[k] ?? '–'}`}><i style={{ height: `${(r[k] ?? 0) * 10}%` }} /><span className="mono">{r[k] ?? '–'}</span></div>)}</div>
                {r.note ? <p className="muted">{r.note}</p> : null}
              </div>
            ))}
          </div>
        ) : <p className="dim">Ingen rapporter ennå. Den første kommer på søndag.</p>}
      </section>
    </main>
  );
}
