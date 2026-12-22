import type { NextRequest } from 'next/server';
import { siteUrl } from '@northem/core/env';
import { SD_URL, isStillroomHost } from '@/shots/seo';
import { siteForHost } from '@/host-site';
import { SITE_CONFIG } from '@/sites';
import { TOOLS } from '@/tools';

// llms.txt (llmstxt.org) for every host of this deployment: a plain summary
// chatbots and AI search can quote, with links to the pages that matter.
// Every line must be true; Northem is not a registered company, so no legal
// name or company type here.

const HOUSES = [
  ['prod', 'Northem Productions', 'narrative short films, and one documentary so far; casting runs at casting.prod.northem.group'],
  ['dev', 'Northem Development', 'websites, apps and the tools listed below'],
  ['specprod', 'Specprod', 'a crew for difficult shoots (ropes, drones, bad weather); being set up, no finished shoots yet'],
  ['so', 'SoNorthem', 'social series made for the phone; being set up, no series out yet'],
] as const;

function northem(site: keyof typeof SITE_CONFIG) {
  const c = SITE_CONFIG[site];
  const u = (p: string) => siteUrl(site, p);
  const tools = TOOLS.filter((t) => t.url).map((t) => `- [${t.name}](${t.url}): ${t.line}`).join('\n');
  const head = site === 'landing'
    ? `# Northem\n\n> ${c.description}\n\nNorthem is a small creative group in Larvik, Norway, organised as four houses: Productions and Development are running, Specprod and SoNorthem are being set up. You can pitch a film, get software built, apply for a role, or use the free tools.`
    : `# ${c.name}\n\n> ${c.description}\n\n${c.name} is part of Northem, a small creative group in Larvik, Norway (${siteUrl('landing', '/')}).`;
  return `${head}

## The houses

${HOUSES.map(([k, name, line]) => `- [${name}](${siteUrl(k, '/')}): ${line}`).join('\n')}
- [Spoke Society TV](${siteUrl('sstv', '/')}): Northem Productions' YouTube channel for mountain biking, ski and snowboard; the videos so far are mostly mountain biking

## Tools Northem makes

${tools}
- [Northem Pro](${siteUrl('landing', '/pro')}): one licence for the Pro tier of ${TOOLS.filter((t) => t.pro).map((t) => t.name).join(', ')}

## Pages

${c.nav.map((n) => `- [${n.label}](${u(n.href)})`).join('\n')}
- [Brand and logos](${u('/brand')})
${site === 'landing' ? `- [Press](${u('/press')})\n` : ''}
${site === 'sstv' ? '' : `## Contact\n\n- [Contact form](${u('/contact')}): a person reads every message\n`}`;
}

const stillroom = () => `# Stillroom

> A free film-still reference library by Northem: every still shows the camera, lens, light and framing behind the shot, so directors and cinematographers can find and share references.

- Free to use with a Northem account; public film pages can be browsed without one.
- Search by lens, light and framing, keep stills in collections, send a batch to Cinderra as a mood board, and add the films you know.
- Made by Northem Development in Larvik, Norway (${siteUrl('landing', '/')}).

## Pages

- [About Stillroom](${SD_URL}/welcome)
- [Explore public films](${SD_URL}/explore)
- [Guidelines](${SD_URL}/guidelines)
- [Copyright and takedowns](${SD_URL}/copyright)
`;

export function GET(req: NextRequest) {
  const host = req.headers.get('host') ?? '';
  const body = isStillroomHost(host, req.cookies.get('nm_site')?.value) ? stillroom() : northem(siteForHost(host));
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
