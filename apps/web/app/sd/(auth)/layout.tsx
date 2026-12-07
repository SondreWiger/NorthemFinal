import Link from 'next/link';
import { SiteFooter } from '@/shots/ui/site';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site">
      <header className="sitehead"><Link href="/welcome" className="brand"><i aria-hidden />Stillroom</Link></header>
      <main className="auth">{children}</main>
      <SiteFooter />
    </div>
  );
}
