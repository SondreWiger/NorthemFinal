import Link from 'next/link';

export const CONTACT = 'hello@northem.group';
export const LEGAL_UPDATED = '8 December 2026';

export function SiteFooter() {
  return (
    <footer className="sitefoot">
      <div className="sitefoot-in">
        <span className="brand small"><i aria-hidden />Stillroom</span>
        <span className="dim">A Northem tool. Signs in with your Northem account.</span>
        <nav>
          <Link href="/explore">Films</Link>
          <Link href="/guidelines">Guidelines</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/cookies">Cookies</Link>
          <Link href="/copyright">Copyright</Link>
          <a href={`mailto:${CONTACT}`}>Contact</a>
        </nav>
      </div>
    </footer>
  );
}
