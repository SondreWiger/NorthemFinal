import { NextResponse, type NextRequest } from 'next/server';
import { supabaseAdmin, hasServiceRole } from '@northem/core/supabase/admin';
import { syncOrgEverywhere } from '@northem/core/suite-team';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * GET /api/cron/suite-sync (Vercel Cron, nightly; see vercel.json)
 *
 * The portal already syncs a company's team to every app when someone joins,
 * leaves or changes role. This catches anything that changed another way
 * (a role edited in the database, an app that was down at the time).
 * Vercel sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new NextResponse('Unauthorized', { status: 401 });
  if (!hasServiceRole()) return NextResponse.json({ skipped: 'no service role' });
  const { data } = await supabaseAdmin().from('org_apps').select('org_id').eq('enabled', true).not('external_id', 'is', null);
  const orgIds = Array.from(new Set(((data ?? []) as { org_id: string }[]).map((r) => r.org_id)));
  const results: Record<string, unknown> = {};
  for (const id of orgIds) results[id] = await syncOrgEverywhere(id);
  return NextResponse.json({ orgs: orgIds.length, results });
}
