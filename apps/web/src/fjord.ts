// Fjord, the Mac browser from Northem Development (apps/web/app/fjord). The app
// is built and published elsewhere; this page only links to its releases.

export const FJORD_URL = (process.env.NEXT_PUBLIC_FJORD_URL ?? 'https://fjord.northem.group').replace(/\/$/, '');
export const FJORD_RELEASES = 'https://github.com/SondreWiger/fjord/releases';
// Always the newest release, so the button never needs an update here.
export const FJORD_DOWNLOAD = `${FJORD_RELEASES}/latest/download/Fjord.dmg`;
export const FJORD_LINE = 'A web browser for the Mac, with a start page you can draw on and notes that stay on top of your game.';

/** Same hostname rule as proxy.ts, for files the proxy leaves alone (robots.txt, sitemap.xml, llms.txt). */
export function isFjordHost(host: string | null): boolean {
  return (host ?? '').split(':')[0]!.toLowerCase().split('.')[0] === 'fjord';
}

/** The newest version number, from the file Fjord itself reads to update. Null when GitHub can't be reached. */
export async function fjordVersion(): Promise<string | null> {
  try {
    const res = await fetch(`${FJORD_RELEASES}/latest/download/update.json`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const { body } = await res.json() as { body: string };
    const version: unknown = JSON.parse(body)?.mac?.version;
    return typeof version === 'string' && /^\d+(\.\d+)+$/.test(version) ? version : null;
  } catch {
    return null;
  }
}
