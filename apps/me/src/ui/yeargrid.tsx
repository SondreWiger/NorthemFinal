'use client';
import { useMemo, useState } from 'react';
import { cycle, useChecks, type H, type S } from './habits';

const DAYS = ['M', 'T', 'O', 'T', 'F', 'L', 'S'];
const MON = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'des'];
const add = (d: string, n: number) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const isoWeek = (day: string) => { const t = new Date(day + 'T12:00:00Z'); const n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); const y = Date.UTC(t.getUTCFullYear(), 0, 1); return Math.floor((t.getTime() - y) / 864e5 / 7) + 1; };

function streaks(get: (d: string) => S, start: string, today: string) {
  let best = 0, run = 0, cur = 0;
  for (let d = start; d <= today; d = add(d, 1)) { run = get(d) === 'done' ? run + 1 : 0; best = Math.max(best, run); }
  // Today still open: the streak counts up to yesterday until today is ticked.
  let d = get(today) === 'done' ? today : add(today, -1);
  while (d >= start && get(d) === 'done') { cur++; d = add(d, -1); }
  return { best, cur };
}

export function YearGrid({ habits, initial, start, rows, today }: { habits: H[]; initial: Record<string, S>; start: string; rows: number; today: string }) {
  const [map, set] = useChecks(initial);
  const [pick, setPick] = useState(habits[0]?.id ?? '');
  const h = habits.find((x) => x.id === pick) ?? habits[0];
  const end = add(start, rows * 14 - 1);
  const stats = useMemo(() => {
    if (!h) return null;
    const get = (d: string) => map[`${h.id}|${d}`] ?? null;
    let done = 0, part = 0, none = 0;
    for (let d = start; d <= end; d = add(d, 1)) { const s = get(d); if (s === 'done') done++; else if (s === 'part') part++; else if (s === 'none') none++; }
    return { done, part, none, ...streaks(get, start, today) };
  }, [map, h, start, end, today]);
  if (!h) return null;
  return (
    <div className="stack" style={{ ['--c' as string]: h.color, gap: 18 }}>
      <div className="tabs">{habits.map((x) => (
        <button key={x.id} type="button" aria-pressed={x.id === h.id} style={{ ['--c' as string]: x.color }} onClick={() => setPick(x.id)}><i />{x.name}</button>
      ))}</div>
      {stats ? (
        <div className="stats">
          <div className="stat"><span className="mono dim">Streak nå</span><b>{stats.cur}</b></div>
          <div className="stat"><span className="mono dim">Beste streak</span><b>{stats.best}</b></div>
          <div className="stat"><span className="mono dim">Gjort</span><b>{stats.done}<span className="dim" style={{ fontSize: 16 }}> / {rows * 14}</span></b></div>
          <div className="stat"><span className="mono dim">Delvis · ingen data</span><b>{stats.part}<span className="dim"> · </span>{stats.none}</b></div>
        </div>
      ) : null}
      <div className="legend">
        <span><i className="cell" data-s="done" />Gjort</span><span><i className="cell" data-s="part" />Delvis</span>
        <span><i className="cell" data-s="none" />Ingen data</span><span><i className="cell" />Ikke gjort</span>
        <span className="dim">Trykk på en dag for å bytte</span>
      </div>
      <div className="yg" role="grid" aria-label={`${h.name}, hele året`}>
        <div />{DAYS.map((d, i) => <div key={`a${i}`} className={`h ${i > 4 ? 'we' : ''}`}>{d}</div>)}<div />
        {DAYS.map((d, i) => <div key={`b${i}`} className={`h ${i > 4 ? 'we' : ''}`}>{d}</div>)}<div />
        {Array.from({ length: rows }, (_, r) => {
          const s = add(start, r * 14);
          const months: string[] = [];
          const cells = Array.from({ length: 14 }, (_, c) => {
            const d = add(s, c); const dn = Number(d.slice(8)); const m = Number(d.slice(5, 7)) - 1;
            if (dn === 1 || (r === 0 && c === 0)) months.push(MON[m]! + (m === 0 || (r === 0 && c === 0) ? ` ${d.slice(2, 4)}` : ''));
            const st = map[`${h.id}|${d}`] ?? null; const future = d > today;
            return [
              c === 7 ? <div key="sp" /> : null,
              <button key={d} type="button" className={`cell ${m % 2 ? 'alt' : ''} ${dn === 1 ? 'first' : ''} ${d === today ? 'today' : ''} ${future ? 'future' : ''}`}
                data-s={st ?? ''} disabled={future} title={d} aria-label={`${d}: ${st ?? 'ikke gjort'}`} onClick={() => set(h.id, d, cycle(st))}><i>{dn}</i></button>,
            ];
          });
          return [
            <div key={`l${r}`} className="rl">U{isoWeek(s)}–{isoWeek(add(s, 7))}<small>{s.slice(8)}.{s.slice(5, 7)}</small></div>,
            ...cells.flat(),
            <div key={`m${r}`} className="ml">{months.map((m) => <b key={m}>{m}</b>)}</div>,
          ];
        })}
      </div>
    </div>
  );
}
