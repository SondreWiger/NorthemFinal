'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';

const LINKS = [['/', 'Library'], ['/films', 'Films'], ['/collections', 'Collections'], ['/submissions', 'Submissions']] as const;

export function Nav({ review }: { review: number | null }) {
  const path = usePathname();
  return (
    <nav className="tabs">
      {LINKS.map(([href, label]) => {
        const on = href === '/' ? path === '/' || path.startsWith('/shot') : path.startsWith(href);
        return <Link key={href} href={href} aria-current={on ? 'page' : undefined}>{label}</Link>;
      })}
      {review != null ? <Link href="/review" aria-current={path.startsWith('/review') ? 'page' : undefined}>Review{review ? <span className="badge">{review}</span> : null}</Link> : null}
    </nav>
  );
}

/** The search box in the top bar; keeps the current filters when you search from the library. */
export function TopSearch() {
  const path = usePathname();
  const sp = useSearchParams();
  const keep = path === '/' ? [...sp.entries()].filter(([k]) => k !== 'q' && k !== 'page') : [];
  const input = useRef<HTMLInputElement>(null);
  // "/" jumps to the search box from anywhere, as in most tools.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || (e.target as HTMLElement)?.closest('input, textarea, select, [contenteditable]')) return;
      e.preventDefault(); input.current?.focus(); input.current?.select();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <form className="topsearch" action="/" method="get" role="search">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden><circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.6" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      <input ref={input} key={sp.get('q') ?? ''} name="q" defaultValue={path === '/' ? sp.get('q') ?? '' : ''} placeholder="Search films, DPs, cameras, lenses, locations…" aria-label="Search the library" />
      {keep.map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
    </form>
  );
}
