// Times portal pages against the mock and counts Supabase requests per page.
import fs from 'node:fs';
import os from 'node:os';
const DIR = process.env.BENCH_DIR ?? os.tmpdir();
const BASE = 'http://127.0.0.1:3001', MOCK = 'http://127.0.0.1:54321';
const N = Number(process.env.N ?? 15);
const state = 'abcdefghijklmnopqrstuv';
const pages = {
  'home (/)': '/',
  'projects': '/projects',
  'sign-in page, signed out': '/login',
  'open Screenplay Studio (SSO hand-off)': `/oauth/sps?state=${state}&redirect_uri=${encodeURIComponent('https://sps.example/auth/partner/northem/callback')}`,
};
const out = {};
for (const alg of ['ES256', 'HS256']) {
  const cookie = `sb-127-auth-token=${fs.readFileSync(`${DIR}/cookie-${alg}.txt`, 'utf8')}`;
  for (const [name, path] of Object.entries(pages)) {
    const headers = name.includes('signed out') ? {} : { cookie };
    for (let i = 0; i < 3; i++) await (await fetch(BASE + path, { headers, redirect: 'manual' })).text();
    const times = []; let reqs = 0, status = 0;
    for (let i = 0; i < N; i++) {
      await fetch(MOCK + '/__reset');
      const t = performance.now();
      const r = await fetch(BASE + path, { headers, redirect: 'manual' });
      await r.text();
      times.push(performance.now() - t); status = r.status;
      await new Promise((res) => setTimeout(res, 150)); // let after() work land
      reqs = (await (await fetch(MOCK + '/__stats')).json()).count;
    }
    times.sort((a, b) => a - b);
    out[`${alg} | ${name}`] = { median_ms: Math.round(times[Math.floor(N / 2)]), supabase_requests: reqs, status };
  }
}
console.log(JSON.stringify(out, null, 1));
