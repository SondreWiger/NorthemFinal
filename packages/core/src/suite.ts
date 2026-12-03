import 'server-only';
import { createHmac } from 'node:crypto';
import { env } from './env';
import type { OrgRole } from './types';

/**
 * Northem Suite: one account on the portal opens every app.
 *
 * Screenplay Studio, Graphite, Cinderra and Philia each keep their own
 * database. They sign people in with a short-lived assertion this portal
 * signs, the same protocol Cinderra already speaks for "Log in with
 * Screenplay Studio" (see SUITE.md):
 *
 *   1. The app sends the browser to /oauth/<app>?state=…&redirect_uri=…
 *   2. The portal signs the person in if needed, then redirects to
 *      redirect_uri?state=…&assertion=<body>.<sig>
 *   3. The app checks the signature, makes or finds the account and the
 *      org's workspace, and starts its own session.
 *
 * body = base64url(JSON), sig = base64url(HMAC-SHA256(key, body)) with
 * key = HMAC-SHA256(secret, "<aud>-sso-v1"). Each app has its own secret, so a
 * leak at one app can't sign people in to another.
 */

export type SuiteApp = 'screenplay_studio' | 'graphite' | 'cinderra' | 'philia' | 'castingcall';

export interface SuiteAppInfo {
  id: SuiteApp;
  name: string;
  /** What it's for, in one line, for the launcher. */
  blurb: string;
  /** The audience name inside assertions; matches the app's verifier. */
  aud: string;
  /** Short glyph for nav and cards. */
  glyph: string;
  accent: string;
  url: () => string;
  /** Env var holding the shared secret. Without it the app is a plain link. */
  secretEnv: string;
  /** Extra origins allowed for redirect_uri (previews, custom domains). */
  originsEnv: string;
  /** Whether the app speaks the sign-in hand-off at all. */
  sso: boolean;
}

const trim = (u: string) => u.replace(/\/$/, '');

export const SUITE_APPS: Record<SuiteApp, SuiteAppInfo> = {
  screenplay_studio: {
    id: 'screenplay_studio', name: 'Screenplay Studio', aud: 'sps', glyph: '✦', accent: '#e8b04b',
    blurb: 'Scripts, breakdowns, schedules, call sheets and the shoot itself.',
    url: () => trim(process.env.SPS_BASE_URL ?? 'https://screenplaystudio.fun'),
    secretEnv: 'SUITE_SECRET_SPS', originsEnv: 'SUITE_ORIGINS_SPS', sso: true,
  },
  graphite: {
    id: 'graphite', name: 'Graphite', aud: 'graphite', glyph: '◇', accent: '#9aa4b2',
    blurb: 'The company wiki: linked notes, docs, databases and tasks.',
    url: () => trim(process.env.GRAPHITE_BASE_URL ?? 'https://graphite.cinderra.fun'),
    secretEnv: 'SUITE_SECRET_GRAPHITE', originsEnv: 'SUITE_ORIGINS_GRAPHITE', sso: true,
  },
  cinderra: {
    id: 'cinderra', name: 'Cinderra', aud: 'cinderra', glyph: '▤', accent: '#ff7a59',
    blurb: 'Boards for mood, story, planning and anything visual.',
    url: () => trim(process.env.CINDERRA_BASE_URL ?? 'https://cinderra.fun'),
    secretEnv: 'SUITE_SECRET_CINDERRA', originsEnv: 'SUITE_ORIGINS_CINDERRA', sso: true,
  },
  philia: {
    id: 'philia', name: 'Philia', aud: 'philia', glyph: '◎', accent: '#7c9cff',
    blurb: 'Team chat and intranet: channels, threads, calls and announcements.',
    url: () => trim(process.env.PHILIA_BASE_URL ?? 'https://philia.app'),
    secretEnv: 'SUITE_SECRET_PHILIA', originsEnv: 'SUITE_ORIGINS_PHILIA', sso: true,
  },
  castingcall: {
    id: 'castingcall', name: 'Casting', aud: 'castingcall', glyph: '◐', accent: '#d9a441',
    blurb: 'Casting calls, applicants, self-tapes and auditions for Northem Productions.',
    url: () => env.castingUrl,
    secretEnv: 'SUITE_SECRET_CASTINGCALL', originsEnv: 'SUITE_ORIGINS_CASTINGCALL', sso: true,
  },
};

export const SUITE_ORDER: SuiteApp[] = ['screenplay_studio', 'philia', 'graphite', 'cinderra', 'castingcall'];

/** Where each app receives the assertion. One path for every app. */
export const SUITE_CALLBACK_PATH = '/auth/partner/northem/callback';
/** Where each app starts the hand-off. `?next=/path` lands there afterwards. */
export const SUITE_START_PATH = '/auth/partner/northem';

export function isSuiteApp(x: unknown): x is SuiteApp {
  return typeof x === 'string' && x in SUITE_APPS;
}

/** The app whose assertion audience is `aud` (the /oauth/<aud> path segment). */
export function appByAud(aud: string): SuiteAppInfo | null {
  return Object.values(SUITE_APPS).find((a) => a.aud === aud || a.id === aud) ?? null;
}

function secretOf(app: SuiteAppInfo): string {
  return process.env[app.secretEnv] ?? '';
}

/** True when the hand-off is set up for this app on this deployment. */
export function ssoReady(app: SuiteAppInfo): boolean {
  return app.sso && secretOf(app).length >= 32;
}

/** Only the app's own callback, on its own origin (or a listed extra one). */
export function isAllowedRedirect(app: SuiteAppInfo, redirectUri: string): boolean {
  try {
    const u = new URL(redirectUri);
    const allowed = [app.url(), ...(process.env[app.originsEnv] ?? '').split(',')]
      .map((o) => trim(o.trim()))
      .filter(Boolean);
    if (!allowed.includes(u.origin)) return false;
    if (u.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) return false;
    return u.pathname === SUITE_CALLBACK_PATH && !u.username && !u.password;
  } catch {
    return false;
  }
}

export interface SuiteClaims {
  sub: string;
  name: string;
  email?: string;
  /** True when the portal has confirmed the person owns `email`. */
  email_verified?: boolean;
  avatar_url?: string;
  org?: { id: string; slug: string; name: string; role: OrgRole; logo_url?: string; accent?: string };
  /** Where in the app to land, if the portal asked for somewhere specific. */
  next?: string;
}

/** Sign an assertion for `app`, bound to the state the app issued. Valid for two minutes. */
export function signAssertion(app: SuiteAppInfo, state: string, claims: SuiteClaims): string {
  const secret = secretOf(app);
  if (!secret) throw new Error(`${app.secretEnv} is not set`);
  const key = createHmac('sha256', secret).update(`${app.aud}-sso-v1`).digest();
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(JSON.stringify({ ...claims, iss: 'northem', aud: app.aud, state, iat: now, exp: now + 120 })).toString('base64url');
  const sig = createHmac('sha256', key).update(body).digest('base64url');
  return `${body}.${sig}`;
}

/**
 * A one-minute bearer for the app's API, acting as portal user `sub`, so the
 * portal can read scripts, pages and records live without a pasted token.
 * Same secret as sign-in, different key label ("<aud>-api-v1") and audience,
 * so neither can be replayed as the other. The apps treat it as read-only and
 * only honour it for someone who has opened the app from the portal before.
 */
export function signApiToken(app: SuiteAppInfo, sub: string): string {
  const secret = secretOf(app);
  if (!secret) throw new Error(`${app.secretEnv} is not set`);
  const aud = `${app.aud}-api`;
  const key = createHmac('sha256', secret).update(`${aud}-v1`).digest();
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(JSON.stringify({ iss: 'northem', aud, sub, scope: 'read', iat: now, exp: now + 60 })).toString('base64url');
  return `nst_${body}.${createHmac('sha256', key).update(body).digest('base64url')}`;
}

/** The shared secret, for apps whose partner API takes it as a bearer (Cinderra). */
export function partnerSecret(app: SuiteAppInfo): string {
  return secretOf(app);
}

/** A link that opens `app` signed in, landing on `to` inside it. */
export function suiteOpenHref(app: SuiteApp, to?: string): string {
  const q = new URLSearchParams({ app });
  if (to) q.set('to', to);
  return `/suite/open?${q}`;
}

/**
 * A stored link into one of the apps (project_links.external_url), rewritten
 * to open through the portal so the person lands signed in. Anything else is
 * returned unchanged.
 */
export function suiteHrefFor(provider: string, url: string | null | undefined): string | null {
  if (!url) return null;
  if (!isSuiteApp(provider)) return url;
  const app = SUITE_APPS[provider];
  try {
    const u = new URL(url);
    if (u.origin !== new URL(app.url()).origin || !ssoReady(app)) return url;
    return suiteOpenHref(provider, `${u.pathname}${u.search}${u.hash}`);
  } catch {
    return url;
  }
}
