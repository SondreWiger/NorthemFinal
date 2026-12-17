import type { ReactNode } from 'react';
import { initials } from '@northem/core/format';
import { DEPARTMENT_GROUPS, deptLabel } from '@northem/core/roles';
import { NorthemMark } from '../micro';
import { rng } from '../micro';
import { MobileBar, NavLinks, type NavItem } from './client';
import { ShrinkImageUploads } from './shrink';

export { NavLinks, MobileBar, Submit, ConfirmSubmit } from './client';
export type { NavItem } from './client';

export function UserAvatar({ name, src, size = 32 }: { name: string; src?: string | null; size?: number }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="av" src={src} alt="" width={size} height={size} style={{ width: size, height: size }} />;
  }
  const r = rng(name || '?');
  const hue = Math.floor(r() * 360);
  return (
    <span className="av" aria-hidden style={{ width: size, height: size, fontSize: size * 0.38, background: `hsl(${hue} 32% 38%)` }}>
      {initials(name || '?')}
    </span>
  );
}

export function AppShell({ brand, product, accent, logoUrl, nav, me, orgs, children }: {
  brand: string; product: string; accent?: string; logoUrl?: string | null; nav: NavItem[];
  /** Companies this person belongs to; shows a switcher when there's more than one. */
  orgs?: { current: string; list: { slug: string; name: string }[] };
  me: { name: string; sub: string; avatar?: string | null; href: string }; children: ReactNode;
}) {
  const side = (
    <>
      <a href="/" className="app-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {logoUrl ? <img src={logoUrl} alt="" /> : <NorthemMark />}
        <span>{brand}<small>{product}</small></span>
      </a>
      {orgs ? (
        <form action="/suite/switch" method="post" className="app-orgs">
          <label className="app-nav-label" htmlFor="org-switch">Company</label>
          <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
            <select id="org-switch" name="org" className="input" defaultValue={orgs.current}>
              {orgs.list.map((o) => <option key={o.slug} value={o.slug}>{o.name}</option>)}
            </select>
            <button className="btn btn-sm">Go</button>
          </div>
        </form>
      ) : null}
      <NavLinks items={nav} />
      <div className="app-me">
        <UserAvatar name={me.name} src={me.avatar} />
        <a href={me.href}><strong>{me.name || 'You'}</strong><small>{me.sub}</small></a>
        <form action="/auth/signout" method="post"><button className="btn btn-ghost btn-sm" title="Sign out" aria-label="Sign out">⎋</button></form>
      </div>
    </>
  );
  return (
    <div className="app" style={accent ? ({ ['--accent' as string]: accent }) : undefined}>
      <aside className="app-side app-side-desktop">{side}</aside>
      <div style={{ minWidth: 0 }}>
        <div className="app-mobile-only"><MobileBar title={brand}>{side}</MobileBar></div>
        <main className="app-main" id="main">{children}</main>
        <ShrinkImageUploads />
      </div>
    </div>
  );
}

export function PageHeader({ title, sub, crumbs, actions }: { title: ReactNode; sub?: ReactNode; crumbs?: { href: string; label: string }[]; actions?: ReactNode }) {
  return (
    <header className="ph">
      <div>
        {crumbs?.length ? <div className="crumbs">{crumbs.map((c, i) => <span key={c.href}>{i ? ' / ' : ''}<a href={c.href}>{c.label}</a></span>)}</div> : null}
        <h1>{title}</h1>
        {sub ? <p>{sub}</p> : null}
      </div>
      {actions ? <div className="ph-actions">{actions}</div> : null}
    </header>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><strong>{title}</strong>{children}</div>;
}

export function Notice({ kind, children }: { kind?: 'ok' | 'bad'; children: ReactNode }) {
  return <div className={`notice ${kind ? `notice-${kind}` : ''}`} role={kind === 'bad' ? 'alert' : 'status'}>{children}</div>;
}

/** Department checkboxes, grouped (film, specialty shoots, development, social). `first` puts a group on top. */
export function DeptPicker({ name = 'departments', selected = [], first }: { name?: string; selected?: readonly string[]; first?: string }) {
  const groups = [...DEPARTMENT_GROUPS].sort((a, b) => Number(b.key === first) - Number(a.key === first));
  return (
    <div className="dept-picker">
      {groups.map((g) => (
        <fieldset key={g.key} className="dept-group">
          <legend>{g.label}</legend>
          <div className="row">
            {g.items.map((d) => (
              <label key={d} className="check small"><input type="checkbox" name={name} value={d} defaultChecked={selected.includes(d)} />{deptLabel(d)}</label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

/** The loading state for an app page (loading.tsx): a header and a few cards. */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <header className="ph"><div><div className="skel" style={{ width: 260, height: 30 }} /><div className="skel" style={{ width: 340, height: 14, marginTop: 10 }} /></div></header>
      <div className="grid-3" style={{ marginBottom: 20 }}>
        {[0, 1, 2].map((i) => <div key={i} className="card"><div className="skel" style={{ width: '40%', height: 26 }} /><div className="skel" style={{ width: '70%', height: 12, marginTop: 8 }} /></div>)}
      </div>
      <div className="card">{[0, 1, 2, 3].map((i) => <div key={i} className="skel" style={{ height: 14, margin: '10px 0', width: `${90 - i * 12}%` }} />)}</div>
    </div>
  );
}
