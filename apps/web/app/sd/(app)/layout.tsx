import { Suspense } from 'react';
import Link from 'next/link';
import { myCollections, pendingReviews, session } from '@/shots/data';
import { cinderraReady } from '@/shots/cinderra';
import { Nav, TopSearch } from '@/shots/ui/nav';
import { TrayBar, TrayProvider } from '@/shots/ui/tray';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [{ me, demo }, cols, review] = await Promise.all([session(), myCollections(), pendingReviews()]);
  const initials = me.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <TrayProvider>
      <header className="topbar">
        <Link href="/" className="brand"><i aria-hidden />Stillroom</Link>
        <Nav review={me.moderator ? review : null} />
        <Suspense fallback={<div className="topsearch" />}><TopSearch /></Suspense>
        <div className="topright">
          <Link href="/add" className="btn btn-sm">Add stills</Link>
          {demo ? <span className="dim" style={{ fontSize: 12 }}>Demo</span> : null}
          <Link href="/account" className="avatar" title={`${me.name}: account`} aria-label="Account">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {me.avatar ? <img src={me.avatar} alt="" /> : initials}
          </Link>
        </div>
      </header>
      {children}
      <TrayBar collections={cols.map((c) => ({ id: c.id, name: c.name }))} cinderra={cinderraReady()} />
    </TrayProvider>
  );
}
