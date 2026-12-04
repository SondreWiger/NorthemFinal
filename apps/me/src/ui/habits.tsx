'use client';
import { useState, useTransition } from 'react';
import { setCheck } from '../actions';

export type S = 'done' | 'part' | 'none' | null;
export type H = { id: string; slug: string; name: string; color: string; weekly_target: number | null };
const NEXT: Record<string, S> = { null: 'done', done: 'part', part: 'none', none: null };
const LABEL: Record<string, string> = { null: 'Ikke gjort', done: 'Gjort', part: 'Delvis', none: 'Ingen data' };
export const cycle = (s: S) => NEXT[String(s)] ?? null;

/** Local state that writes through to the server and rolls back on failure. */
export function useChecks(initial: Record<string, S>) {
  const [map, setMap] = useState(initial);
  const [, start] = useTransition();
  const set = (habitId: string, day: string, s: S) => {
    const key = `${habitId}|${day}`; const prev = map[key] ?? null;
    setMap((m) => ({ ...m, [key]: s }));
    start(async () => {
      const r = await setCheck(habitId, day, s);
      if (!r.ok) setMap((m) => ({ ...m, [key]: prev }));
    });
  };
  return [map, set] as const;
}

export function HabitTiles({ habits, day, initial, streaks }: { habits: H[]; day: string; initial: Record<string, S>; streaks: Record<string, number> }) {
  const [map, set] = useChecks(initial);
  return (
    <div className="tiles">
      {habits.map((h) => {
        const s = map[`${h.id}|${day}`] ?? null;
        const streak = (streaks[h.id] ?? 0) + (s === 'done' && !initial[`${h.id}|${day}`] ? 1 : 0);
        return (
          <button key={h.id} type="button" className="tile" data-s={s ?? ''} style={{ ['--c' as string]: h.color }}
            onClick={() => set(h.id, day, cycle(s))} aria-label={`${h.name}: ${LABEL[String(s)]}. Trykk for å endre.`}>
            <span className="mark" />
            <span className="nm">{h.name}</span>
            <span className="row between"><span className="st">{LABEL[String(s)]}</span>{streak > 1 ? <span className="streak">{streak}🔥</span> : null}</span>
          </button>
        );
      })}
    </div>
  );
}
