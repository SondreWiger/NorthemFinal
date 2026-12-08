import Link from 'next/link';
import { LEGAL_UPDATED } from './site';

export function Legal({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <main className="legal">
      <nav className="legal-nav">
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/cookies">Cookies</Link>
        <Link href="/guidelines">Guidelines</Link>
        <Link href="/copyright">Copyright</Link>
      </nav>
      <article>
        <h1>{title}</h1>
        <p className="dim small">Last updated {LEGAL_UPDATED}</p>
        <p className="lead">{intro}</p>
        {children}
      </article>
    </main>
  );
}
