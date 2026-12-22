import type { Metadata } from 'next';
import { getRoster } from '@northem/core/queries';
import { SPORTS, sportOf } from '@/sstv';
import { RiderGrid, VTop } from '@/sstv-ui';

export const revalidate = 600;
export const metadata: Metadata = { title: 'Riders', description: 'The riders and skiers on Spoke Society TV.' };

export default async function Riders() {
  const riders = (await getRoster('sstv')).filter((m) => m.rider);
  const groups = SPORTS.map((s) => ({ ...s, list: riders.filter((m) => sportOf(m.person.known_for) === s.key) }));
  const other = riders.filter((m) => !sportOf(m.person.known_for));
  return (
    <>
      <VTop kicker="Spoke Society TV / Riders" title="Riders" count={riders.length} intro="Everyone who has ridden in front of our cameras." />
      {riders.length ? (
        <nav className="v-wrap v-jump" aria-label="Sports">
          {groups.filter((g) => g.list.length).map((g) => <a key={g.key} href={`#${g.key}`} data-sport={g.key}>{g.name} <b>{g.list.length}</b></a>)}
        </nav>
      ) : <p className="v-wrap v-lede">No riders listed yet.</p>}
      {groups.filter((g) => g.list.length).map((g) => (
        <section key={g.key} id={g.key} className="v-wrap v-sec-sm" aria-labelledby={`${g.key}-h`} data-sport={g.key}>
          <h2 id={`${g.key}-h`} className="v-group-h"><span>{g.n}</span>{g.name}</h2>
          <RiderGrid riders={g.list} />
        </section>
      ))}
      {other.length ? (
        <section className="v-wrap v-sec-sm" aria-labelledby="other-h">
          <h2 id="other-h" className={groups.some((g) => g.list.length) ? 'v-group-h' : 'nm-sr'}>{groups.some((g) => g.list.length) ? <><span>04</span>More riders</> : 'All riders'}</h2>
          <RiderGrid riders={other} />
        </section>
      ) : null}
    </>
  );
}
