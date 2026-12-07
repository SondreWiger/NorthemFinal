import { Suspense } from 'react';
import Link from 'next/link';
import { myCollections, session } from '@/shots/data';
import { cinderraReady } from '@/shots/cinderra';
import { Nav, TopSearch } from '@/shots/ui/nav';
import { TrayBar, TrayProvider } from '@/shots/ui/tray';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [{ me, demo }, cols] = await Promise.all([session(), myCollections()]);
  const initials = me.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <TrayProvider>
      <header className="topbar">
        <Link href="/" className="brand"><i aria-hidden />Stillroom</Link>
        <Nav />
        <Suspense fallback={<div className="topsearch" />}><TopSearch /></Suspense>
        <div className="topright">
          <Link href="/add" className="btn btn-sm">Add stills</Link>
          {demo ? <span className="dim" style={{ fontSize: 12 }}>Demo</span> : <form action="/auth/signout" method="post"><button>Sign out</button></form>}
          <span className="avatar" title={me.name}>{initials}</span>
        </div>
      </header>
      {children}
      <TrayBar collections={cols.map((c) => ({ id: c.id, name: c.name }))} cinderra={cinderraReady()} />
    </TrayProvider>
  );
}
