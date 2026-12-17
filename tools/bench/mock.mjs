// Fake Supabase (Auth + PostgREST) that answers after a fixed delay and counts requests.
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
const DIR = process.env.BENCH_DIR ?? os.tmpdir();
const DELAY = Number(process.env.DELAY ?? 40);
const PORT = Number(process.env.PORT ?? 54321);
const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'ES256', use: 'sig', key_ops: ['verify'] };
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const UID = '11111111-1111-4111-8111-111111111111', ORG = '22222222-2222-4222-8222-222222222222';
const now = Math.floor(Date.now() / 1000);
const claims = { sub: UID, email: 'test@example.com', role: 'authenticated', aud: 'authenticated', exp: now + 86400, iat: now, session_id: 's1', aal: 'aal1', is_anonymous: false };
function jwt(alg) {
  const h = b64(alg === 'ES256' ? { alg, typ: 'JWT', kid: 'k1' } : { alg, typ: 'JWT' });
  const p = b64(claims);
  const sig = alg === 'ES256' ? crypto.sign('sha256', Buffer.from(`${h}.${p}`), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url') : crypto.createHmac('sha256', 'x').update(`${h}.${p}`).digest('base64url');
  return `${h}.${p}.${sig}`;
}
const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', email_confirmed_at: new Date().toISOString(), app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
for (const alg of ['ES256', 'HS256']) {
  const session = { access_token: jwt(alg), refresh_token: 'r', expires_at: now + 86400, expires_in: 86400, token_type: 'bearer', user };
  fs.writeFileSync(`${DIR}/cookie-${alg}.txt`, 'base64-' + Buffer.from(JSON.stringify(session)).toString('base64url'));
}
const org = { id: ORG, slug: 'northem', name: 'Northem', branding: {}, created_at: new Date().toISOString() };
const rows = {
  orgs: [org], org_domains: [], profiles: [{ id: UID, display_name: 'Test Person', links: [], theme: {}, is_public: true, onboarded_at: new Date().toISOString(), avatar_url: null }],
  org_members: [{ org_id: ORG, user_id: UID, role: 'owner', status: 'active' }],
  role_permissions: [{ role: 'owner', perm: 'projects.create' }], notifications: [], project_members: [], projects: [], org_apps: [], suite_links: [],
};
let count = 0; const log = [];
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/__stats') { res.end(JSON.stringify({ count, log })); return; }
  if (u.pathname === '/__reset') { count = 0; log.length = 0; res.end('ok'); return; }
  count++; log.push(`${req.method} ${u.pathname}`);
  setTimeout(() => {
    res.setHeader('content-type', 'application/json');
    if (u.pathname === '/auth/v1/.well-known/jwks.json') return res.end(JSON.stringify({ keys: [jwk] }));
    if (u.pathname === '/auth/v1/user') return res.end(JSON.stringify(user));
    if (u.pathname === '/casting/api/open-roles') return res.end(JSON.stringify({ productions: [] }));
    if (u.pathname.startsWith('/rest/v1/rpc/')) return res.end('[]');
    const t = u.pathname.replace('/rest/v1/', '');
    const data = rows[t] ?? [];
    if (req.method === 'HEAD') { res.setHeader('content-range', `*/${data.length}`); return res.end(); }
    if ((req.headers.accept ?? '').includes('vnd.pgrst.object')) {
      // maybeSingle: return the first row, or 406-style "no rows"
      const first = t === 'org_domains' ? null : data[0];
      if (!first) { res.statusCode = 406; return res.end(JSON.stringify({ code: 'PGRST116', details: 'The result contains 0 rows', message: 'no rows' })); }
      return res.end(JSON.stringify(first));
    }
    res.setHeader('content-range', `0-${Math.max(0, data.length - 1)}/${data.length}`);
    res.end(JSON.stringify(data));
  }, DELAY);
}).listen(PORT, () => console.log('mock on', PORT, 'delay', DELAY));
