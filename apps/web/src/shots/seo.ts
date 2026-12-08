// Stillroom's public address, for canonical links, sitemaps and structured data.
export const SD_URL = (process.env.NEXT_PUBLIC_STILLROOM_URL ?? 'https://sd.northem.group').replace(/\/$/, '');

/** A JSON-LD block. `<` is escaped so text can't close the script tag. */
export function jsonLd(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, '\\u003c') };
}

/** Is this request for Stillroom? (sd. or stillroom. host, or a preview set to it.) */
export function isStillroomHost(host: string, siteCookie?: string) {
  const h = host.split(':')[0]!.toLowerCase();
  const sub = h.split('.')[0]!;
  if (sub === 'sd' || sub === 'stillroom') return true;
  return (h.endsWith('.vercel.app') || h === 'localhost') && siteCookie === 'sd';
}
