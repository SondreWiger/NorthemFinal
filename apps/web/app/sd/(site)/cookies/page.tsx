import type { Metadata } from 'next';
import { Legal } from '@/shots/ui/legal';
import { CONTACT } from '@/shots/ui/site';

export const metadata: Metadata = { title: 'Cookie policy', alternates: { canonical: '/cookies' } };

export default function Cookies() {
  return (
    <Legal title="Cookie policy" intro="Stillroom only uses cookies and browser storage that it needs to work. There are no advertising or analytics cookies, so there is nothing to accept or decline.">
      <h2>Cookies</h2>
      <table className="ctable">
        <thead><tr><th>Name</th><th>What it does</th><th>How long</th></tr></thead>
        <tbody>
          <tr><td className="tech">sb-…-auth-token</td><td>Keeps you signed in to your Northem account. It is set for northem.group, so signing in to the portal also signs you in here.</td><td>Until you sign out, refreshed while you use it</td></tr>
          <tr><td className="tech">nm_site</td><td>Only on preview builds: remembers which Northem site to show.</td><td>Browser session</td></tr>
        </tbody>
      </table>

      <h2>Browser storage</h2>
      <table className="ctable">
        <thead><tr><th>Name</th><th>What it does</th><th>How long</th></tr></thead>
        <tbody>
          <tr><td className="tech">sd-tray-v1</td><td>The stills you have selected, so the selection survives moving between pages.</td><td>Until you clear it</td></tr>
          <tr><td className="tech">sd-cookie-notice</td><td>Remembers that you closed the cookie notice.</td><td>Until you clear it</td></tr>
        </tbody>
      </table>
      <p>These stay in your browser and are never sent to us.</p>

      <h2>Your choices</h2>
      <p>You can delete cookies and site data in your browser settings at any time. If you block the sign-in cookie, you can’t stay signed in to Stillroom.</p>
      <p>Questions: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
    </Legal>
  );
}
