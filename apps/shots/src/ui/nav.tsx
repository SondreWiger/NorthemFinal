'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [['/', 'Library'], ['/films', 'Films'], ['/collections', 'Collections'], ['/add', '+ Add']] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav className="nav">
      {LINKS.map(([href, label]) => {
        const on = href === '/' ? path === '/' || path.startsWith('/shot') : path.startsWith(href) || (href === '/films' && path.startsWith('/films'));
        return <Link key={href} href={href} aria-current={on ? 'page' : undefined}>{label}</Link>;
      })}
    </nav>
  );
}
