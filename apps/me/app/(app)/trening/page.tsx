import type { Metadata } from 'next';
import { base, planFor, sessions, tests } from '@/data';
import { METRICS, PLAN, SESSION_KINDS, metric } from '@/content';
import { addDays, fmtTime, monday, pretty, weekdayName } from '@/time';
import { deleteSession, deleteTest, logSession, logTest, setPlanStart } from '@/actions';

export const metadata: Metadata = { title: 'Trening' };
const KIND: Record<string, string> = Object.fromEntries(SESSION_KINDS.map((k) => [k.key, k.label]));

export default async function Training() {
  const { profile, now } = await base();
  const day = now.day;
  const [ses, tst] = await Promise.all([sessions(addDays(day, -60), addDays(day, 7)), tests()]);
  const plan = planFor(day, profile.plan_start);
  const mon = monday(day);
  const week = Array.from({ length: 7 }, (_, i) => addDays(mon, i));

  return (
    <main>
      <section className="sect" style={{ marginTop: 14 }}>
        <h2>Planen <span className="mono">uke {plan.week} av 20 · runde {plan.round}</span></h2>
        <div className="phases">
          {PLAN.map((p) => (
            <div key={p.key} className={`phase ${p.key === plan.phase.key ? 'on' : ''}`}>
              <span className="mono dim">Uke {p.weeks[0]}–{p.weeks[1]}</span><b>{p.name}</b>
            </div>
          ))}
        </div>
        <p className="muted" style={{ marginTop: 10 }}>{plan.phase.focus} 3 løp, 2 styrke, svøm og én hviledag hver uke. Etter uke 20 starter runden på nytt med de nye testtallene som utgangspunkt.</p>
      </section>

      <section className="sect">
        <h2>Denne uka <span className="mono">{pretty(mon)} → {pretty(addDays(mon, 6))}</span></h2>
        <div className="week">
          {week.map((d) => {
            const p = planFor(d, profile.plan_start).today;
            const did = ses.filter((s) => s.day === d);
            return (
              <div key={d} className={`wd k-${p.kind} ${d === day ? 'today' : ''} ${did.length ? 'did' : ''}`}>
                <span className="mono dim">{weekdayName(d).slice(0, 3)} {Number(d.slice(8))}.</span>
                <b><span className="kdot" />{p.title}</b>
                <p>{p.detail}</p>
                {did.map((s) => <span key={s.id} className="pill ok">✓ {KIND[s.kind]}{s.minutes ? ` ${s.minutes} min` : ''}{s.km ? ` ${s.km} km` : ''}</span>)}
              </div>
            );
          })}
        </div>
        <p className="dim" style={{ fontSize: 12, marginTop: 10 }}>Undervann og dykk: aldri alene. Alltid en makker på kanten som vet hva du gjør.</p>
      </section>

      <section className="sect grid g2">
        <form action={logSession} className="card">
          <h2><span>Logg økt</span><span className="dim">krysser av vanen</span></h2>
          <div className="fields">
            <label>Type<select name="kind" defaultValue={plan.today.kind === 'hvile' ? 'lop' : plan.today.kind}>{SESSION_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}</select></label>
            <label>Dag<input type="date" name="day" defaultValue={day} max={day} /></label>
            <label>Minutter<input name="minutes" inputMode="numeric" /></label>
            <label>Km<input name="km" inputMode="decimal" /></label>
          </div>
          <label style={{ marginTop: 10 }}>Notat<input name="note" placeholder="Hvordan gikk det? Ærlig." /></label>
          <button className="btn btn-goal" style={{ marginTop: 12 }}>Logg</button>
        </form>
        <form action={logTest} className="card">
          <h2><span>Logg testresultat</span><span className="dim">tid som 12:30</span></h2>
          <div className="fields">
            <label>Test<select name="metric">{METRICS.map((m) => <option key={m.key} value={m.key}>{m.label} ({m.unit})</option>)}</select></label>
            <label>Resultat<input name="value" required placeholder="12:30 eller 9" /></label>
            <label>Dag<input type="date" name="day" defaultValue={day} max={day} /></label>
          </div>
          <label style={{ marginTop: 10 }}>Notat<input name="note" placeholder="Bane, mølle, basseng …" /></label>
          <button className="btn btn-goal" style={{ marginTop: 12 }}>Lagre</button>
        </form>
      </section>

      <section className="sect grid g2">
        <div className="card">
          <h2><span>Siste økter</span><span className="dim">60 dager</span></h2>
          <div className="list">
            {ses.length ? ses.slice(0, 30).map((s) => (
              <div key={s.id} className={`k-${s.kind}`}>
                <span className="kdot" /><div className="grow"><b>{KIND[s.kind]}</b> <span className="dim">{pretty(s.day)}</span>{s.note ? <div className="muted" style={{ fontSize: 13 }}>{s.note}</div> : null}</div>
                <span className="mono dim">{s.minutes ? `${s.minutes} min` : ''}{s.km ? ` · ${s.km} km` : ''}</span>
                <form action={deleteSession}><input type="hidden" name="id" value={s.id} /><button className="btn-x" aria-label="Slett">×</button></form>
              </div>
            )) : <p className="dim">Ingen økter ennå. Den første er den viktigste.</p>}
          </div>
        </div>
        <div className="card">
          <h2><span>Testresultater</span></h2>
          <div className="list">
            {tst.length ? tst.slice(0, 30).map((t) => {
              const m = metric(t.metric);
              return (
                <div key={t.id}>
                  <div className="grow"><b>{m?.label ?? t.metric}</b> <span className="dim">{pretty(t.day)}</span>{t.note ? <div className="muted" style={{ fontSize: 13 }}>{t.note}</div> : null}</div>
                  <span className="mono" style={{ fontSize: 14 }}>{m?.fmt === 'time' ? fmtTime(t.value) : t.value} {m?.fmt === 'time' ? '' : m?.unit}</span>
                  <form action={deleteTest}><input type="hidden" name="id" value={t.id} /><button className="btn-x" aria-label="Slett">×</button></form>
                </div>
              );
            }) : <p className="dim">Ingen tester ennå. Ta en baseline denne uka: 3000 m, pull-ups, armhevinger, 200 m svøm.</p>}
          </div>
        </div>
      </section>

      <section className="sect">
        <form action={setPlanStart} className="card row between">
          <div><b>Planen startet {pretty(monday(profile.plan_start))}</b><div className="dim" style={{ fontSize: 13 }}>Flytt starten hvis du vil begynne runden på nytt. Den legges alltid på en mandag.</div></div>
          <div className="row"><input type="date" name="plan_start" defaultValue={profile.plan_start} style={{ width: 170 }} /><button className="btn btn-sm">Flytt</button></div>
        </form>
      </section>
    </main>
  );
}
