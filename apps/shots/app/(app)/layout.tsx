import Link from 'next/link';
import { myCollections, session, stats } from '@/data';
import { cinderraReady } from '@/cinderra';
import { Nav } from '@/ui/nav';
import { TrayBar, TrayProvider } from '@/ui/tray';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [{ me, demo }, n, cols] = await Promise.all([session(), stats(), myCollections()]);
  const items = [
    <><b>{n.shots.toLocaleString('en')}</b> shots</>, <><b>{n.films.toLocaleString('en')}</b> films</>,
    <>Camera · lens · light · framing · colour</>, <>Pick shots → send a batch to Cinderra</>,
    ...(demo ? [<>Demo library: made-up films, drawn stills</>] : []),
  ];
  return (
    <TrayProvider>
      <div className="strip" aria-hidden>
        <div className="track">{[0, 1].map((k) => items.map((it, i) => <span key={`${k}-${i}`}>{it}</span>))}</div>
      </div>
      <div className="shell">
        <header className="top">
          <Link href="/" className="brand" aria-label="Shot Data home">
            <b>SD<i>/</i></b><span className="mono dim">Shot Data · Northem</span>
          </Link>
          <Nav />
          <div className="who">
            <span className="mono dim">{me.name}</span>
            {demo ? null : <form action="/auth/signout" method="post"><button className="mono">Sign out</button></form>}
          </div>
        </header>
        {children}
      </div>
      <TrayBar collections={cols.map((c) => ({ id: c.id, name: c.name }))} cinderra={cinderraReady()} />
    </TrayProvider>
  );
}
