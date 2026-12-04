'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [['/', 'I dag'], ['/mal', 'Målet'], ['/trening', 'Trening'], ['/vaner', 'Vaner'], ['/logg', 'Logg'], ['/regler', 'Regler']] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav className="nav">
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={(href === '/' ? path === '/' : path.startsWith(href)) ? 'page' : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
