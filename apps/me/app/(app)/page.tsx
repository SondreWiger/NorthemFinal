import type { Metadata } from 'next';
import Link from 'next/link';
import { addictions, base, bests, checks, dayLog, daysSince, planFor, reports, sessions, tests, weekStatus } from '@/data';
import { GOALS, SHARED, metric } from '@/content';
import { addDays, fmtTime, monday, pretty } from '@/time';
import { addictionEvent, bumpWater, logSession, saveDay, saveShutdown, setFeel } from '@/actions';
import { HabitTiles, type S } from '@/ui/habits';

export const metadata: Metadata = { title: 'I dag' };

const KINDS: Record<string, string> = { lop: 'løp', styrke: 'styrke', svom: 'svøm', klatring: 'klatring', hvile: 'hvile' };
const SHUTDOWN_FROM = 21 * 60 + 15, MORNING = 5 * 60;

export default async function Today() {
  const { habits, profile, now } = await base();
  const day = now.day, yesterday = addDays(day, -1);
  const [chk, ses, log, tst, reps, ads] = await Promise.all([checks(addDays(day, -60), day), sessions(addDays(day, -14), day), dayLog(day), tests(), reports(), addictions()]);
  const plan = planFor(day, profile.plan_start);
  const wk = weekStatus(ses, day);
  const shutdown = now.minutes >= SHUTDOWN_FROM || now.minutes < MORNING;

  const initial: Record<string, S> = {};
  for (const c of chk) initial[`${c.habit_id}|${c.day}`] = c.state;
  const streaks: Record<string, number> = {};
  for (const h of habits) {
    let n = 0, d = yesterday;
    while (initial[`${h.id}|${d}`] === 'done') { n++; d = addDays(d, -1); }
    streaks[h.id] = n;
  }

  // Rule 3.4: no two zero days in a row. Rule 5.2: 48 hours to act.
  const trained = (d: string) => ses.some((s) => s.day === d && s.kind !== 'annet');
  const zeroYesterday = !trained(yesterday) && !trained(day);
  const anyDone = (d: string) => chk.some((c) => c.day === d && c.state === 'done') || trained(d);
  const apathy = !anyDone(day) && !anyDone(yesterday) && !anyDone(addDays(day, -2));
  const sunday = now.weekday === 6 && !reps.some((r) => r.week === monday(day));
  const loggedToday = ses.some((s) => s.day === day && s.plan_key === plan.key);
  const best = bests(tst);
  const goals = profile.goal === 'begge' ? [GOALS.delta, GOALS['330']] : [GOALS[profile.goal]];

  return (
    <main className="stack" style={{ gap: 14 }}>
      {shutdown ? (
        <section className="shutdown">
          <span className="mono" style={{ color: 'var(--bad)' }}>Regel 1 · klokka er {now.hhmm}</span>
          <div className="huge">Shutdown.</div>
          <ol><li>Stopp med en gang</li><li>Skriv stikkord</li><li>Reis deg opp</li><li>Kaldt vann i ansiktet</li><li>Telefonen ut av soverommet</li></ol>
          <form action={saveShutdown} className="row" style={{ alignItems: 'stretch' }}>
            <input name="note" placeholder="Stikkord, 1–2 minutter. Resten tar du i morgen." style={{ flex: 1, minWidth: 220 }} />
            <button className="btn" style={{ background: 'var(--bad)', color: '#000', borderColor: 'var(--bad)' }}>Lagre og legg deg</button>
          </form>
        </section>
      ) : null}

      {apathy ? <div className="alert bad"><span className="n">5.2</span><div><b>48 timer uten handling</b>Nå er det ikke lov å vente. Tren, gjør skole, og ta kontakt med oppfølgingspersonen din i dag.</div></div>
        : zeroYesterday && !shutdown ? <div className="alert warn"><span className="n">3.4</span><div><b>I går var null-dag</b>To på rad er ikke lov. Dagens økt er ikke valgfri.</div></div> : null}
      {sunday ? <div className="alert warn"><span className="n">7.1</span><div><b>Søndag: rapport</b><Link href="/regler#rapport">Skriv ukas status</Link> før du legger deg.</div></div> : null}

      <section className="hero">
        <div className="card today-h">
          <span className="mono dim">{pretty(day)} · uke {plan.week} av 20 · runde {plan.round}</span>
          <div className="huge" style={{ marginTop: 10 }}>{plan.phase.name}</div>
          <p className="muted" style={{ marginTop: 10, maxWidth: 460 }}>{plan.phase.focus}</p>
          <div className="meters" style={{ marginTop: 20 }}>
            {[{ l: 'Løpeøkter', v: wk.runs, t: 3 }, { l: 'Styrkeøkter', v: wk.strength, t: 2 }, { l: 'Treningsdager', v: wk.days, t: 5 }].map((m) => (
              <div key={m.l} className="meter">
                <div className="row between"><span className="mono dim">{m.l} denne uka</span><b>{m.v}<span className="dim">/{m.t}</span></b></div>
                <div className={`bar ${m.v >= m.t ? 'ok' : ''}`}><i style={{ width: `${Math.min(100, (m.v / m.t) * 100)}%` }} /></div>
              </div>
            ))}
          </div>
        </div>
        <div className={`session ${plan.today.kind === 'hvile' ? 'rest' : ''} ${loggedToday ? 'logged' : ''}`}>
          <span className="mono">Dagens økt · {KINDS[plan.today.kind]}</span>
          <div className="huge">{plan.today.title}</div>
          <p>{plan.today.detail}</p>
          {plan.today.kind === 'hvile' ? <Link href="/regler#rapport" className="btn btn-sm" style={{ alignSelf: 'flex-start' }}>Til rapporten</Link>
            : loggedToday ? <span className="mono">✓ Logget i dag. Bra.</span> : (
              <form action={logSession} className="row">
                <input type="hidden" name="kind" value={plan.today.kind} />
                <input type="hidden" name="plan_key" value={plan.key} />
                <input type="hidden" name="day" value={day} />
                <input name="minutes" inputMode="numeric" placeholder="Minutter" style={{ width: 110 }} />
                {plan.today.kind === 'lop' ? <input name="km" inputMode="decimal" placeholder="Km" style={{ width: 90 }} /> : null}
                <button className="btn">Gjort ✓</button>
              </form>
            )}
        </div>
      </section>

      <section className="quick" aria-label="Rask logg">
        <div className="card">
          <span className="mono dim">Vann</span>
          <div className="row between"><b className="n">{log?.water ?? 0}</b><form action={bumpWater.bind(null, day, 1)}><button className="btn btn-goal">+ glass</button></form></div>
        </div>
        {(['mood', 'energy'] as const).map((k) => (
          <div key={k} className="card">
            <span className="mono dim">{k === 'mood' ? 'Humør' : 'Energi'} i dag</span>
            <div className="five">{[1, 2, 3, 4, 5].map((n) => <form key={n} action={setFeel.bind(null, day, k, n)}><button aria-pressed={log?.[k] === n}>{n}</button></form>)}</div>
          </div>
        ))}
        {ads.slice(0, 1).map((a) => (
          <div key={a.id} className="card ad" style={{ ['--c' as string]: a.color }}>
            <span className="mono dim">{a.name} · dager rene</span>
            <div className="row between"><b className="n">{daysSince(a.clean_since)}</b>
              <form action={addictionEvent}><input type="hidden" name="addiction_id" value={a.id} /><button name="kind" value="urge" className="btn btn-sm btn-white">Trang motstått</button></form></div>
          </div>
        ))}
        {ads.length ? null : <Link href="/logg?t=avhengighet" className="card" style={{ textDecoration: 'none' }}><span className="mono dim">Avhengighet</span><b>Start en teller →</b></Link>}
      </section>
      <nav className="row" style={{ gap: 6 }}>
        {[['mat', 'Logg måltid'], ['avhengighet', 'Tellere'], ['sosialt', 'Logg sosialt'], ['skjerm', 'Skjermtid og telefon']].map(([k, l]) => <Link key={k} href={`/logg?t=${k}`} className="btn btn-sm">{l} →</Link>)}
      </nav>

      <section className="card">
        <h2><span>Vaner i dag</span><Link href="/vaner" className="dim">Hele året →</Link></h2>
        <HabitTiles habits={habits} day={day} initial={initial} streaks={streaks} />
        <p className="dim" style={{ fontSize: 12, marginTop: 10 }}>Trykk for å bytte: gjort → delvis → ingen data → ikke gjort. En logget økt krysser av treningen automatisk.</p>
      </section>

      <section className="grid g2">
        <form action={saveDay} className="card">
          <h2><span>Søvn og skole</span><span className="dim">Regel 1 + 2</span></h2>
          <input type="hidden" name="day" value={day} />
          <div className="fields">
            <label>La meg i går<input type="time" name="bed_at" defaultValue={log?.bed_at?.slice(0, 5) ?? ''} /></label>
            <label>Stod opp<input type="time" name="up_at" defaultValue={log?.up_at?.slice(0, 5) ?? ''} /></label>
            <label>Skole (min)<input name="school_min" inputMode="numeric" defaultValue={log?.school_min ?? ''} placeholder="120" /></label>
            <label>Uten telefon?<select name="phone_free" defaultValue={log?.phone_free === null || log?.phone_free === undefined ? '' : log.phone_free ? 'ja' : 'nei'}><option value="">–</option><option value="ja">Ja</option><option value="nei">Nei</option></select></label>
          </div>
          <div className="row between" style={{ marginTop: 12 }}>
            <span className="dim" style={{ fontSize: 12 }}>Mål: seng 23:15, opp 07:15, 2 t skole på hverdager.</span>
            <button className="btn btn-sm btn-white">Lagre</button>
          </div>
          {log?.note ? <pre className="dim" style={{ whiteSpace: 'pre-wrap', fontFamily: 'var(--mono)', fontSize: 12, marginTop: 12 }}>{log.note}</pre> : null}
        </form>
        <div className="card">
          <h2><span>Tallene som må slås</span><Link href="/mal" className="dim">{goals.map((g) => g.name).join(' / ')} →</Link></h2>
          {SHARED.map((s) => {
            const m = metric(s.metric)!; const b = best.get(s.metric);
            const pct = b ? Math.min(100, m.lower ? (s.target / b.value) * 100 : (b.value / s.target) * 100) : 0;
            const ok = b && (m.lower ? b.value <= s.target : b.value >= s.target);
            return (
              <div key={s.metric} className="std">
                <span style={{ fontWeight: 700 }}>{s.text}</span>
                <span className="v">{b ? (m.fmt === 'time' ? fmtTime(b.value) : b.value) : '—'}{ok ? ' ✓' : ''}</span>
                <div className={`bar ${ok ? 'ok' : ''}`}><i style={{ width: `${pct}%` }} /></div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
