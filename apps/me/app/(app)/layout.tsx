import Link from 'next/link';
import { base } from '@/data';
import { GOALS, SHARED } from '@/content';
import { Nav } from '@/ui/nav';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await base();
  const goal = profile.goal === 'begge' ? null : GOALS[profile.goal];
  const color = goal?.color ?? GOALS.delta.color;
  const name = goal ? `${goal.name} · ${goal.long}` : 'DELTA eller 330 skvadron';
  // The goal runs across the top of every page, on purpose.
  const items = [<>Målet: <b>{name}</b></>, ...SHARED.map((s) => <>{s.text}</>), <>Ingen null-dager to dager på rad</>, <>Seng 23:15 · opp 07:15</>];
  return (
    <div style={{ ['--goal' as string]: color }}>
      <div className="strip" aria-label={`Målet: ${name}`}>
        <div className="track">{[0, 1].map((k) => items.map((it, i) => <span key={`${k}-${i}`} aria-hidden={k === 1}>{it}</span>))}</div>
      </div>
      <div className="shell">
        <header className="top">
          <Link href="/" className="brand"><b>MEG<i>.</i></b><span className="mono dim">operativsystem v1</span></Link>
          <Nav />
          <div className="who">
            <Link href="/mal" className="pill goal">{goal ? goal.name : 'DELTA / 330'}</Link>
            <form action="/auth/signout" method="post"><button className="mono">Logg ut</button></form>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
