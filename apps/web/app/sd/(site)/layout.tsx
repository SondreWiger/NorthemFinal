import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter } from '@/shots/ui/site';

// The public pages (landing and legal) may be indexed; the library may not.
export const metadata: Metadata = { robots: { index: true, follow: true } };

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site">
      <header className="sitehead">
        <Link href="/welcome" className="brand"><i aria-hidden />Stillroom</Link>
        <nav className="sitenav">
          <Link href="/explore" className="btn btn-ghost btn-sm">Films</Link>
          <Link href="/login" className="btn btn-ghost btn-sm">Sign in</Link>
          <Link href="/signup" className="btn btn-primary btn-sm">Get started</Link>
        </nav>
      </header>
      {children}
      <SiteFooter />
    </div>
  );
}
