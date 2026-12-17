import type { Metadata } from 'next';
import Link from 'next/link';
import { addictionEvents, addictions, base, dayLog, days, daysSince, device, deviceEvents, meals, social } from '@/data';
import { addDays, monday, pretty } from '@/time';
import { addAddiction, addMeal, addSocial, addictionEvent, archiveAddiction, bumpWater, deleteRow, saveDevice, saveScreen } from '@/actions';

export const metadata: Metadata = { title: 'Logg' };

const TABS = [['mat', 'Mat'], ['avhengighet', 'Avhengighet'], ['sosialt', 'Sosialt'], ['skjerm', 'Skjerm og telefon']] as const;
type Tab = (typeof TABS)[number][0];

export default async function Log(props: PageProps<'/logg'>) {
  const sp = await props.searchParams;
  const tab: Tab = TABS.some(([k]) => k === sp.t) ? (sp.t as Tab) : 'mat';
  const { now } = await base();
  return (
    <main>
      <section className="sect" style={{ marginTop: 14 }}>
        <h2>Logg <span className="mono">ærlig, raskt, hver dag</span></h2>
        <nav className="tabs big">
          {TABS.map(([k, l]) => <Link key={k} href={`/logg?t=${k}`} aria-pressed={k === tab} className="tabbtn">{l}</Link>)}
        </nav>
      </section>
      {tab === 'mat' ? <Food day={now.day} /> : tab === 'avhengighet' ? <Addictions /> : tab === 'sosialt' ? <SocialLog day={now.day} /> : <Screen day={now.day} />}
    </main>
  );
}

function Del({ table, id }: { table: string; id: string }) {
  return <form action={deleteRow}><input type="hidden" name="table" value={table} /><input type="hidden" name="id" value={id} /><button className="btn-x" aria-label="Slett">×</button></form>;
}

/* ------------------------------------------------------------------ mat */

const KINDS = [['frokost', 'Frokost'], ['lunsj', 'Lunsj'], ['middag', 'Middag'], ['kvelds', 'Kvelds'], ['snack', 'Snack']] as const;
const Q: Record<string, string> = { bra: 'Bra', ok: 'Ok', soppel: 'Søppel' };

async function Food({ day }: { day: string }) {
  const from = addDays(day, -6);
  const [list, log, week] = await Promise.all([meals(from, day), dayLog(day), days(from, day)]);
  const today = list.filter((m) => m.day === day);
  const protein = today.reduce((s, m) => s + (m.protein_g ?? 0), 0);
  const water = log?.water ?? 0;
  const main = today.filter((m) => ['frokost', 'lunsj', 'middag'].includes(m.kind)).length;
  return (
    <>
      <section className="sect grid g3">
        <div className="card big-num"><span className="mono dim">Hovedmåltider i dag</span><b>{main}<span className="dim">/3</span></b><div className={`bar ${main >= 3 ? 'ok' : ''}`}><i style={{ width: `${Math.min(100, (main / 3) * 100)}%` }} /></div></div>
        <div className="card big-num"><span className="mono dim">Protein i dag</span><b>{protein}<span className="dim"> g</span></b><div className={`bar ${protein >= 120 ? 'ok' : ''}`}><i style={{ width: `${Math.min(100, (protein / 120) * 100)}%` }} /></div><span className="dim" style={{ fontSize: 12 }}>Mål: rundt 120 g når du trener hardt.</span></div>
        <div className="card big-num">
          <span className="mono dim">Vann i dag</span>
          <div className="row between"><b>{water}<span className="dim"> glass</span></b>
            <div className="row"><form action={bumpWater.bind(null, day, -1)}><button className="btn btn-sm" aria-label="Ett glass mindre">−</button></form><form action={bumpWater.bind(null, day, 1)}><button className="btn btn-goal">+ glass</button></form></div></div>
          <div className={`bar ${water >= 8 ? 'ok' : ''}`}><i style={{ width: `${Math.min(100, (water / 8) * 100)}%` }} /></div>
        </div>
      </section>

      <section className="sect grid g2">
        <form action={addMeal} className="card">
          <h2><span>Logg måltid</span><span className="dim">{pretty(day)}</span></h2>
          <input type="hidden" name="day" value={day} />
          <div className="seg">{KINDS.map(([k, l], i) => <label key={k}><input type="radio" name="kind" value={k} defaultChecked={i === guessMeal()} />{l}</label>)}</div>
          <label style={{ marginTop: 12 }}>Hva spiste du?<input name="what" required placeholder="Havregrøt med banan og peanøttsmør" /></label>
          <div className="fields" style={{ marginTop: 10 }}>
            <label>Protein (g, ca.)<input name="protein_g" inputMode="numeric" placeholder="30" /></label>
            <label>Klokka<input type="time" name="at" /></label>
          </div>
          <div className="seg q" style={{ marginTop: 12 }}>{Object.entries(Q).map(([k, l]) => <label key={k} data-q={k}><input type="radio" name="quality" value={k} defaultChecked={k === 'ok'} />{l}</label>)}</div>
          <button className="btn btn-goal" style={{ marginTop: 12, width: '100%' }}>Logg måltid</button>
        </form>
        <div className="card">
          <h2><span>I dag</span></h2>
          <div className="list">
            {today.length ? today.map((m) => (
              <div key={m.id}><span className={`qdot q-${m.quality}`} /><div className="grow"><b>{KINDS.find(([k]) => k === m.kind)?.[1]}</b> <span className="dim">{m.at?.slice(0, 5)}</span><div className="muted" style={{ fontSize: 13 }}>{m.what}</div></div>
                <span className="mono dim">{m.protein_g ? `${m.protein_g} g` : ''}</span><Del table="me_meals" id={m.id} /></div>
            )) : <p className="dim">Ingenting logget ennå i dag.</p>}
          </div>
        </div>
      </section>

      <section className="sect">
        <h2>Siste 7 dager</h2>
        <div className="week7">
          {Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => {
            const ms = list.filter((m) => m.day === d); const w = week.find((x) => x.day === d)?.water ?? 0;
            return (
              <div key={d} className={`wd ${d === day ? 'today' : ''}`}>
                <span className="mono dim">{pretty(d).split(' ')[0]!.slice(0, 3)} {Number(d.slice(8))}.</span>
                <div className="meals">{ms.map((m) => <i key={m.id} className={`q-${m.quality}`} title={m.what} />)}</div>
                <span className="mono">{ms.length} måltid · {w} glass</span>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
function guessMeal() {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  return h < 10 ? 0 : h < 14 ? 1 : h < 19 ? 2 : 3;
}

/* ----------------------------------------------------------- avhengighet */

async function Addictions() {
  const [list, events] = await Promise.all([addictions(), addictionEvents()]);
  const triggers = new Map<string, number>();
  for (const e of events) if (e.trigger) triggers.set(e.trigger.toLowerCase(), (triggers.get(e.trigger.toLowerCase()) ?? 0) + 1);
  const top = [...triggers].sort((a, b) => b[1] - a[1]).slice(0, 6);
  return (
    <>
      <section className="sect">
        {list.length ? (
          <div className="addicts">
            {list.map((a) => {
              const d = daysSince(a.clean_since);
              const ev = events.filter((e) => e.addiction_id === a.id);
              const urges7 = ev.filter((e) => e.kind === 'urge' && Date.parse(e.at) > Date.now() - 7 * 864e5).length;
              return (
                <article key={a.id} className="addict" style={{ ['--c' as string]: a.color }}>
                  <header className="row between"><b className="nm">{a.name}</b><form action={archiveAddiction}><input type="hidden" name="id" value={a.id} /><button className="btn-x" title="Arkiver" aria-label="Arkiver">×</button></form></header>
                  <div className="huge days">{d}</div>
                  <span className="mono">{d === 1 ? 'dag ren' : 'dager rene'} · rekord {Math.max(a.best_days, d)}</span>
                  <div className="row" style={{ marginTop: 6 }}><span className="pill">{urges7} trang motstått siste 7 d</span></div>
                  <form action={addictionEvent} className="stack" style={{ marginTop: 14 }}>
                    <input type="hidden" name="addiction_id" value={a.id} />
                    <input name="trigger" placeholder="Hva trigget det? (kjedsomhet, stress, sent oppe …)" />
                    <div className="row">
                      <button name="kind" value="urge" className="btn btn-white" style={{ flex: 1 }}>Trang motstått ✊</button>
                      <button name="kind" value="relapse" className="btn btn-sm danger">Sprekk</button>
                    </div>
                  </form>
                </article>
              );
            })}
          </div>
        ) : <div className="card"><p className="muted">Legg til det du vil slutte med. Telleren starter med en gang.</p></div>}
      </section>

      <section className="sect grid g2">
        <form action={addAddiction} className="card">
          <h2><span>Ny teller</span></h2>
          <div className="fields">
            <label>Hva<input name="name" required placeholder="Snus, porno, gaming, scrolling, sukker …" /></label>
            <label>Ren siden<input type="date" name="since" /></label>
            <label>Farge<input type="color" name="color" defaultValue="#8b6cff" style={{ height: 42, padding: 4 }} /></label>
          </div>
          <button className="btn btn-goal" style={{ marginTop: 12 }}>Start telleren</button>
        </form>
        <div className="card">
          <h2><span>Triggere</span><span className="dim">det som går igjen</span></h2>
          {top.length ? <div className="row">{top.map(([t, n]) => <span key={t} className="pill" style={{ fontSize: 12 }}>{t} × {n}</span>)}</div> : <p className="dim">Skriv hva som trigget når du logger. Mønsteret dukker opp her.</p>}
          <div className="list" style={{ marginTop: 14 }}>
            {events.slice(0, 12).map((e) => {
              const a = list.find((x) => x.id === e.addiction_id);
              return (
                <div key={e.id}><span className={`pill ${e.kind === 'urge' ? 'ok' : 'bad'}`}>{e.kind === 'urge' ? 'Motstått' : 'Sprekk'}</span>
                  <div className="grow"><b>{a?.name ?? 'Arkivert'}</b> <span className="dim">{new Date(e.at).toLocaleString('nb-NO', { timeZone: 'Europe/Oslo', weekday: 'short', hour: '2-digit', minute: '2-digit' })}</span>{e.trigger ? <div className="muted" style={{ fontSize: 13 }}>{e.trigger}</div> : null}</div>
                  <Del table="me_addiction_events" id={e.id} /></div>
              );
            })}
          </div>
        </div>
      </section>
      <p className="dim" style={{ fontSize: 12, marginTop: 18 }}>Sprekk? Regel 6.2: start igjen samme dag. Telleren nullstilles, rekorden står.</p>
    </>
  );
}

/* --------------------------------------------------------------- sosialt */

const SKINDS = [['kjaereste', 'Kjæresten'], ['venner', 'Venner'], ['familie', 'Familie'], ['oppfolging', 'Oppfølgingsperson'], ['annet', 'Annet']] as const;

async function SocialLog({ day }: { day: string }) {
  const mon = monday(day);
  const list = await social(addDays(day, -60), day);
  const wk = list.filter((s) => s.day >= mon);
  const gf = wk.filter((s) => s.kind === 'kjaereste' && s.planned).length;
  const lastFollow = list.find((s) => s.kind === 'oppfolging');
  const followDays = lastFollow ? Math.round((Date.parse(day) - Date.parse(lastFollow.day)) / 864e5) : null;
  return (
    <>
      <section className="sect grid g3">
        <div className="card big-num"><span className="mono dim">Planlagte tidslommer med kjæresten</span><b>{gf}<span className="dim">/2</span></b><div className={`bar ${gf >= 2 ? 'ok' : ''}`}><i style={{ width: `${Math.min(100, gf * 50)}%` }} /></div><span className="dim" style={{ fontSize: 12 }}>Regel 4.1, denne uka</span></div>
        <div className="card big-num"><span className="mono dim">Siste kontakt, oppfølgingsperson</span><b>{followDays === null ? '—' : followDays}<span className="dim">{followDays === null ? '' : ' d siden'}</span></b><span className="dim" style={{ fontSize: 12 }}>Regel 5: ytre rapportering. Ikke la det gå for lenge.</span></div>
        <div className="card big-num"><span className="mono dim">Sosialt denne uka</span><b>{wk.length}<span className="dim"> ganger</span></b><span className="dim" style={{ fontSize: 12 }}>{wk.reduce((s, x) => s + (x.minutes ?? 0), 0)} minutter totalt</span></div>
      </section>
      <section className="sect grid g2">
        <form action={addSocial} className="card">
          <h2><span>Logg</span></h2>
          <input type="hidden" name="day" value={day} />
          <div className="seg">{SKINDS.map(([k, l], i) => <label key={k}><input type="radio" name="kind" value={k} defaultChecked={i === 1} />{l}</label>)}</div>
          <div className="fields" style={{ marginTop: 12 }}>
            <label>Hvem<input name="who" placeholder="Navn" /></label>
            <label>Minutter<input name="minutes" inputMode="numeric" /></label>
            <label>Dag<input type="date" name="day" defaultValue={day} max={day} /></label>
          </div>
          <span className="mono dim" style={{ display: 'block', marginTop: 12 }}>Hvordan var det, 1–5</span>
          <div className="scale five" style={{ marginTop: 6 }}>{[1, 2, 3, 4, 5].map((n) => <label key={n}><input type="radio" name="quality" value={n} />{n}</label>)}</div>
          <label className="check" style={{ marginTop: 12 }}><input type="checkbox" name="planned" /> Planlagt på forhånd</label>
          <label style={{ marginTop: 10 }}>Notat<input name="note" placeholder="Noe å huske? Noe som må tas opp?" /></label>
          <button className="btn btn-goal" style={{ marginTop: 12, width: '100%' }}>Logg</button>
        </form>
        <div className="card">
          <h2><span>Siste 60 dager</span></h2>
          <div className="list">
            {list.length ? list.slice(0, 25).map((s) => (
              <div key={s.id}><span className="pill">{SKINDS.find(([k]) => k === s.kind)?.[1]}</span>
                <div className="grow"><b>{s.who ?? ''}</b> <span className="dim">{pretty(s.day)}{s.planned ? ' · planlagt' : ''}</span>{s.note ? <div className="muted" style={{ fontSize: 13 }}>{s.note}</div> : null}</div>
                <span className="mono dim">{s.minutes ? `${s.minutes} min` : ''}{s.quality ? ` · ${s.quality}/5` : ''}</span><Del table="me_social" id={s.id} /></div>
            )) : <p className="dim">Ingenting logget ennå.</p>}
          </div>
        </div>
      </section>
    </>
  );
}

/* ---------------------------------------------------------------- skjerm */

const EV: Record<string, string> = { shield_on: 'Sperre på', shield_off: 'Sperre av', tried_to_open: 'Prøvde å åpne en app', gave_in_to_rules: 'Ga seg og la bort telefonen', manual_dumb: 'Gikk dum manuelt', policy_changed: 'Nye regler lastet', policy_deferred: 'Slappere regler utsatt til morgen', policy_applied: 'Utsatte regler tatt i bruk', auth_ok: 'Skjermtid-tilgang gitt', auth_denied: 'Skjermtid-tilgang mangler' };

async function Screen({ day }: { day: string }) {
  const from = addDays(day, -13);
  const [dev, events, list, log] = await Promise.all([device(), deviceEvents(), days(from, day), dayLog(day)]);
  const max = Math.max(240, ...list.map((d) => d.screen_min ?? 0));
  return (
    <>
      <section className="sect grid g2">
        <form action={saveDevice} className="card phonecard">
          <h2><span>Dum-telefon</span><span className="dim">iPhone-appen følger dette</span></h2>
          <div className="row" style={{ alignItems: 'flex-end', gap: 14 }}>
            <label>Fra<input type="time" name="dumb_from" defaultValue={dev.dumb_from.slice(0, 5)} /></label>
            <span className="huge" style={{ fontSize: 40, paddingBottom: 4 }}>→</span>
            <label>Til<input type="time" name="dumb_until" defaultValue={dev.dumb_until.slice(0, 5)} /></label>
          </div>
          <span className="mono dim" style={{ display: 'block', marginTop: 14 }}>Hvor streng</span>
          <div className="seg" style={{ marginTop: 6 }}>
            {[[1, 'Mild: sosiale medier og spill'], [2, 'Streng: alt unntatt telefon, meldinger, kart'], [3, 'Brutal: alt, også nettleser']].map(([v, l]) => (
              <label key={v}><input type="radio" name="strict" value={v} defaultChecked={dev.strict === v} />{l}</label>
            ))}
          </div>
          <div className="fields" style={{ marginTop: 12 }}>
            <label>Mas hvert (min)<input name="nag_minutes" inputMode="numeric" defaultValue={dev.nag_minutes} /></label>
          </div>
          <label className="check" style={{ marginTop: 12 }}><input type="checkbox" name="deny_app_removal" defaultChecked={dev.deny_app_removal} /> Hindre sletting av apper i perioden</label>
          <label style={{ marginTop: 10 }}>Unntak (notat)<input name="allow_note" defaultValue={dev.allow_note ?? ''} placeholder="F.eks. Vy, BankID, kalender" /></label>
          <button className="btn btn-goal" style={{ marginTop: 12, width: '100%' }}>Lagre regler for telefonen</button>
        </form>
        <div className="stack">
          <form action={saveScreen} className="card">
            <h2><span>Skjermtid i dag</span><span className="dim">fra Innstillinger → Skjermtid</span></h2>
            <input type="hidden" name="day" value={day} />
            <div className="fields">
              <label>Minutter<input name="screen_min" inputMode="numeric" defaultValue={log?.screen_min ?? ''} placeholder="180" /></label>
              <label>Hentinger<input name="pickups" inputMode="numeric" defaultValue={log?.pickups ?? ''} placeholder="90" /></label>
            </div>
            <button className="btn btn-sm btn-white" style={{ marginTop: 12 }}>Lagre</button>
          </form>
          <div className="card">
            <h2><span>14 dager</span><span className="dim">minutter</span></h2>
            <div className="chart14">
              {Array.from({ length: 14 }, (_, i) => addDays(from, i)).map((d) => {
                const m = list.find((x) => x.day === d)?.screen_min ?? 0;
                return <div key={d} title={`${d}: ${m} min`}><i style={{ height: `${(m / max) * 100}%`, background: m > 180 ? 'var(--bad)' : m > 120 ? 'var(--warn)' : 'var(--ok)' }} /><span className="mono">{Number(d.slice(8))}</span></div>;
              })}
            </div>
          </div>
          <div className="card">
            <h2><span>Fra telefonen</span></h2>
            <div className="list">
              {events.length ? events.slice(0, 10).map((e) => (
                <div key={e.id}><span className="mono">{EV[e.kind] ?? e.kind.replace(/_/g, ' ')}</span><div className="grow" /><span className="dim">{new Date(e.at).toLocaleString('nb-NO', { timeZone: 'Europe/Oslo', weekday: 'short', hour: '2-digit', minute: '2-digit' })}</span></div>
              )) : <p className="dim">Ingenting ennå. Når iPhone-appen er installert, rapporterer den hit når sperren slår inn og når du prøver å bryte den.</p>}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
