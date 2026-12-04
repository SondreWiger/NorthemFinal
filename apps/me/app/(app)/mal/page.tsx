import type { Metadata } from 'next';
import { base, bests, tests } from '@/data';
import { GOALS, SHARED, metric, type GoalKey, type Standard } from '@/content';
import { fmtTime } from '@/time';
import { setGoal } from '@/actions';

export const metadata: Metadata = { title: 'Målet' };

function Std({ s, best }: { s: Standard; best: Map<string, { value: number; day: string }> }) {
  const m = metric(s.metric)!; const b = best.get(s.metric);
  const pct = b ? Math.min(100, m.lower ? (s.target / b.value) * 100 : (b.value / s.target) * 100) : 0;
  const ok = b && (m.lower ? b.value <= s.target : b.value >= s.target);
  const show = (v: number) => (m.fmt === 'time' ? fmtTime(v) : `${v}`);
  return (
    <div className="std">
      <span style={{ fontWeight: 700 }}>{s.text}</span>
      <span className="v">{b ? show(b.value) : '—'} <span className="dim">/ {show(s.target)}</span>{ok ? ' ✓' : ''}</span>
      <div className={`bar ${ok ? 'ok' : ''}`}><i style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

export default async function Goal() {
  const { profile } = await base();
  const best = bests(await tests());
  const pick = profile.goal;
  const side = (k: GoalKey) => (pick === 'begge' ? '' : pick === k ? 'chosen' : 'dimmed');
  return (
    <main>
      <section className="goalhero">
        {(['delta', '330'] as GoalKey[]).flatMap((k, i) => {
          const g = GOALS[k];
          const box = (
            <div key={k} className={`${k === 'delta' ? 'd' : 's'} ${side(k)}`}>
              <span className="mono dim">{g.long}</span>
              <div className="huge" style={{ margin: '12px 0' }}>{g.name}</div>
              <p className="muted" style={{ maxWidth: 420 }}>{g.why}</p>
              <form action={setGoal} style={{ marginTop: 16 }}>
                <input type="hidden" name="goal" value={pick === k ? 'begge' : k} />
                <button className="btn btn-sm" style={pick === k ? undefined : { background: g.color, color: '#000', borderColor: g.color }}>
                  {pick === k ? 'Hold begge åpne' : `Gjør ${g.name} til primærmål`}
                </button>
              </form>
            </div>
          );
          return i === 0 ? [box, <div key="or" className="or">ELLER</div>] : [box];
        })}
      </section>

      <section className="sect">
        <div className="fork">
          <svg width="54" height="54" viewBox="0 0 48 48" fill="none" stroke="var(--fg)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M24 44V26" /><path d="M24 26L10 8" stroke="var(--delta)" /><path d="M24 26L38 8" stroke="var(--sar)" /><path d="M10 8h7M10 8v7" stroke="var(--delta)" /><path d="M38 8h-7M38 8v7" stroke="var(--sar)" /></svg>
          <div>
            <span className="mono dim">Veiskillet · etter VGS og førstegangstjenesten</span>
            <p style={{ fontWeight: 800, fontSize: 20, letterSpacing: '-.01em', marginTop: 4 }}>
              Politihøgskolen → <span style={{ color: 'var(--delta)' }}>DELTA</span>. Sykepleie eller paramedisin → <span style={{ color: 'var(--sar)' }}>330</span>.
            </p>
            <p className="muted" style={{ marginTop: 4 }}>Til da er treningen nesten lik. Slå tallene under, så står begge dørene åpne når du må velge.</p>
          </div>
        </div>
      </section>

      <section className="sect">
        <h2>Felles kjerne <span className="mono">trener for begge</span></h2>
        <div className="card">{SHARED.map((s) => <Std key={s.metric} s={s} best={best} />)}</div>
      </section>

      <section className="sect grid g2">
        {(['delta', '330'] as GoalKey[]).map((k) => {
          const g = GOALS[k];
          return (
            <div key={k} className="stack" style={{ ['--c' as string]: g.color, gap: 14 }}>
              <h2 className="huge" style={{ fontSize: 44, color: g.color }}>{g.name}<span className="mono dim" style={{ marginLeft: 10, letterSpacing: '.06em' }}>veien inn</span></h2>
              <div className="card">
                <ol className="steps">
                  {g.steps.map((s, i) => (
                    <li key={s.t} className={s.gate ? 'gate' : ''}><span className="dot">{i + 1}</span><b>{s.t}</b><span className="muted" style={{ fontSize: 14 }}>{s.d}</span></li>
                  ))}
                </ol>
              </div>
              {g.tests.map((t) => (
                <div key={t.title} className="card"><h2>{t.title}</h2>{t.items.map((s) => <Std key={s.text} s={s} best={best} />)}</div>
              ))}
              <div className="card">
                <h2>Også</h2>
                <ul className="stack" style={{ paddingLeft: 18, gap: 6 }}>{g.notes.map((n) => <li key={n} className="muted">{n}</li>)}</ul>
                <div className="row" style={{ marginTop: 12 }}>{g.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="pill">{s.label} ↗</a>)}</div>
              </div>
            </div>
          );
        })}
      </section>
      <p className="dim" style={{ fontSize: 12, marginTop: 24 }}>Kravene er hentet fra Politihøgskolen og Forsvaret 4. desember 2026. Sjekk kildene før du søker, de endrer seg.</p>
    </main>
  );
}
