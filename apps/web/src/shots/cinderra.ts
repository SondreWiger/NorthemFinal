import 'server-only';
import { SUITE_APPS, partnerSecret, ssoReady } from '@northem/core/suite';
import { env } from '@northem/core/env';
import { label, FRAME_SIZE, LIGHT_KEY } from './vocab';
import type { Shot } from './types';
import type { Me } from './data';

/**
 * Sends stills to Cinderra as a mood board, through Cinderra's partner API
 * (POST /api/partner/v1/import, the same Northem partner secret the portal
 * uses). The board belongs to the person's own Cinderra account, the one
 * "Continue with Northem" signs them in to, so it shows up in their boards.
 */
export function cinderraReady() {
  return ssoReady(SUITE_APPS.cinderra);
}

/** Opens the board in Cinderra, signed in through the portal. */
export function cinderraBoardHref(boardId: string) {
  const q = new URLSearchParams({ app: 'cinderra', to: `/board/${boardId}` });
  return `${env.portalUrl.replace(/\/$/, '')}/suite/open?${q}`;
}

export function caption(s: Shot): string {
  return [
    s.scene,
    [s.focal_mm ? `${Number(s.focal_mm)}mm` : null, s.aperture, label(FRAME_SIZE, s.frame_size), label(LIGHT_KEY, s.light_key)].filter(Boolean).join(' · '),
    [s.camera, s.film_stock].filter(Boolean).join(' · '),
    s.film.cinematographer ? `DP ${s.film.cinematographer}` : null,
  ].filter(Boolean).join('\n');
}

export async function importToCinderra(opts: {
  me: Me; title: string; boardId?: string | null; ref?: string | null; intro?: string;
  shots: Shot[]; url: (s: Shot) => string; link: (s: Shot) => string;
}): Promise<{ boardId: string; created: boolean; added: number }> {
  const app = SUITE_APPS.cinderra;
  const res = await fetch(`${app.url()}/api/partner/v1/import`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${partnerSecret(app)}`, 'X-Partner': 'northem', 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      owner: { external_id: opts.me.id, name: opts.me.name, ...(opts.me.email ? { email: opts.me.email, email_verified: opts.me.verified } : {}) },
      board_id: opts.boardId ?? undefined,
      ref: opts.ref ?? undefined,
      title: opts.title,
      icon: '🎞️',
      intro: opts.intro,
      cards: opts.shots.map((s) => ({
        image_url: opts.url(s),
        title: `${s.film.title}${s.film.year ? ` (${s.film.year})` : ''}`,
        caption: caption(s),
        width: s.width ?? undefined,
        height: s.height ?? undefined,
        link: opts.link(s),
      })),
    }),
  });
  const json = (await res.json().catch(() => ({}))) as { board?: { id: string }; created?: boolean; added?: number; error?: string };
  if (!res.ok || !json.board) throw new Error(json.error || `Cinderra answered ${res.status}.`);
  return { boardId: json.board.id, created: Boolean(json.created), added: json.added ?? 0 };
}
