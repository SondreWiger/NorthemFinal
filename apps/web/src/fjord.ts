// Fjord, the browser from Northem Development (apps/web/app/fjord). The app
// is built and published elsewhere; this page only links to its releases.

export const FJORD_URL = (process.env.NEXT_PUBLIC_FJORD_URL ?? 'https://fjord.northem.group').replace(/\/$/, '');
export const FJORD_RELEASES = 'https://github.com/SondreWiger/fjord/releases';
// Each link always gives the newest file. "latest" is the Mac's; Windows and
// Linux live in releases with a fixed name, marked as pre-releases.
export const FJORD_MAC = `${FJORD_RELEASES}/latest/download/Fjord.dmg`;
export const FJORD_WINDOWS = `${FJORD_RELEASES}/download/windows/Fjord-Setup.exe`;
export const FJORD_DEB = `${FJORD_RELEASES}/download/linux/Fjord.deb`;
export const FJORD_LINUX = `${FJORD_RELEASES}/download/linux/Fjord-linux.tar.gz`;
export const FJORD_LINE = 'A web browser in beta for Mac, Windows and Linux, with a start page you can draw on and notes that stay on top of your game.';

/** Same hostname rule as proxy.ts, for files the proxy leaves alone (robots.txt, sitemap.xml, llms.txt). */
export function isFjordHost(host: string | null): boolean {
  return (host ?? '').split(':')[0]!.toLowerCase().split('.')[0] === 'fjord';
}

/** The newest Mac version number, from the file Fjord itself reads to update. Null when GitHub can't be reached. */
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
