import type { Metadata } from 'next';
import { base, checks } from '@/data';
import { GRID_ROWS, GRID_START } from '@/content';
import { addDays } from '@/time';
import { YearGrid } from '@/ui/yeargrid';
import type { S } from '@/ui/habits';

export const metadata: Metadata = { title: 'Vaner' };

export default async function Habits() {
  const { habits, now } = await base();
  const chk = await checks(GRID_START, addDays(GRID_START, GRID_ROWS * 14 - 1));
  const initial: Record<string, S> = {};
  for (const c of chk) initial[`${c.habit_id}|${c.day}`] = c.state;
  return (
    <main>
      <section className="sect" style={{ marginTop: 14 }}>
        <h2>Hele året <span className="mono">14 dager per rad · samme ark som på papir</span></h2>
        <YearGrid habits={habits} initial={initial} start={GRID_START} rows={GRID_ROWS} today={now.day} />
      </section>
    </main>
  );
}
