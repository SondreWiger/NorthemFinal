import { redirect } from 'next/navigation';
import { getSession, myOrgs } from '@northem/core/session';
import { env, hasSupabase } from '@northem/core/env';
import { suiteOpenHref } from '@northem/core/suite';
import { ORG_ROLE_LABEL } from '@northem/core/roles';
import { AppShell, type NavItem } from '@northem/ui/app';
import { unreadCounts } from '@/data';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!hasSupabase) redirect('/login');
  const s = await getSession();
  if (!s) redirect('/login');
  const [counts, orgs] = await Promise.all([s.role ? unreadCounts() : { notifications: 0 }, myOrgs()]);
  const nav: NavItem[] = s.role ? [
    { href: '/', label: 'Home', icon: '⌂' },
    { href: '/projects', label: 'Projects', icon: '▦' },
    { href: '/apps', label: 'Apps', icon: '⊞' },
    { href: '/team', label: 'Team', icon: '⚇' },
    ...(s.atLeast('crew') ? [{ href: '/inventory', label: 'Gear', icon: '⌗' }] : []),
    // Chat, scripts and casting each have their own app; these open them signed in.
    { href: suiteOpenHref('philia', '/channels/@me'), label: 'Chat ↗', icon: '✉' },
    { href: suiteOpenHref('screenplay_studio', '/dashboard'), label: 'Scripts ↗', icon: '✦' },
    ...(s.atLeast('producer') ? [{ href: suiteOpenHref('castingcall', '/dashboard'), label: 'Casting ↗', icon: '◐' }] : []),
    { href: '/people', label: 'People', icon: '☺' },
    { href: '/notifications', label: 'Notifications', icon: '◔', count: counts.notifications },
    ...(s.atLeast('press') ? [{ href: '/press', label: 'Press room', icon: '✎' }] : []),
    { href: '/me', label: 'My profile', icon: '◐', section: 'You' },
    ...(s.atLeast('producer') || s.perms.size > 1 ? [{ href: env.adminUrl, label: 'Admin', icon: '⚙' }] : []),
  ] : [{ href: '/me', label: 'My profile', icon: '◐' }, { href: '/start', label: 'Set up a company', icon: '+' }];
  return (
    <AppShell
      brand={s.org.branding?.product_name ?? `${s.org.name} Portal`}
      product={s.org.name}
      accent={s.org.branding?.accent}
      logoUrl={s.org.branding?.logo_url}
      nav={nav}
      orgs={orgs.length > 1 ? { current: s.org.slug, list: orgs.map((o) => ({ slug: o.slug, name: o.name })) } : undefined}
      me={{ name: s.profile.display_name || s.email, sub: s.role ? ORG_ROLE_LABEL[s.role] : 'No team yet', avatar: s.profile.avatar_url, href: '/me' }}
    >
      {children}
    </AppShell>
  );
}
