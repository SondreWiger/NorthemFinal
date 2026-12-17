#!/bin/bash
# Times portal pages against a fake Supabase with a fixed delay per request.
# Build the portal first with the same env (see below), then:
#   tools/bench/run.sh [delay_ms]        e.g. 40 (same region) or 90 (US <-> EU)
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
DELAY=${1:-40}
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=anon
export NEXT_PUBLIC_PORTAL_URL=http://127.0.0.1:3001 NEXT_PUBLIC_CASTING_URL=http://127.0.0.1:54321/casting
export SUITE_SECRET_SPS=benchsecretbenchsecretbenchsecret12 SPS_BASE_URL=https://sps.example NEXT_TELEMETRY_DISABLED=1
[ "$BUILD" = 1 ] && (cd "$HERE/../../apps/portal" && npx next build >/dev/null)
DELAY=$DELAY node "$HERE/mock.mjs" >/dev/null & MP=$!
(cd "$HERE/../../apps/portal" && exec npx next start -p 3001 >/dev/null 2>&1) & SP=$!
trap 'kill $MP $SP 2>/dev/null; pkill -P $SP 2>/dev/null || true' EXIT
for i in $(seq 1 40); do curl -s -o /dev/null http://127.0.0.1:3001/login && break; sleep 0.5; done
node "$HERE/bench.mjs"
