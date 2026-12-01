import { NextResponse, type NextRequest } from 'next/server';
import { supabaseAdmin, hasServiceRole } from '@northem/core/supabase/admin';
import { env } from '@northem/core/env';
import { chargeMail, sendMail } from '@northem/core/mail';
import { DEFAULT_SETTINGS, WEEKDAYS, chargeState, teamDate, teamToday, type InvPower, type InvSettings } from '@northem/core/inventory';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

type Item = { id: string; org_id: string; code: string; name: string; power: InvPower; charged_at: string | null; state: string; parent_id: string | null };

/**
 * GET /api/cron/charging?round=morning|evening (Vercel Cron, see vercel.json)
 *
 * Mails the people who look after gear when batteries need charging today:
 * - on the team's charging day, everything with a battery (plus anything
 *   whose last charge is older than the stale limit), and
 * - the day before a booking starts, the batteries on that booking.
 * The evening round only goes out if some are still not marked charged.
 * Vercel sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new NextResponse('Unauthorized', { status: 401 });
  if (!hasServiceRole()) return NextResponse.json({ skipped: 'no service role' });
  const evening = request.nextUrl.searchParams.get('round') === 'evening';
  const db = supabaseAdmin();
  const { date: today, weekday } = teamToday();
  const tomorrow = teamToday(new Date(Date.now() + 864e5)).date;

  const { data: itemRows } = await db.from('inv_items').select('id, org_id, code, name, power, charged_at, state, parent_id')
    .neq('power', 'none').in('state', ['in', 'out', 'repair']).limit(20000);
  const items = (itemRows as Item[]) ?? [];
  const orgIds = [...new Set(items.map((i) => i.org_id))];
  const results: Record<string, unknown> = {};

  for (const org of orgIds) {
    const { data: st } = await db.from('inv_settings').select('*').eq('org_id', org).maybeSingle();
    const settings: InvSettings = (st as InvSettings | null) ?? { org_id: org, ...DEFAULT_SETTINGS };
    const mine = items.filter((i) => i.org_id === org);
    const notToday = (i: Item) => chargeState(i, settings.stale_days) !== 'today';
    const lines: string[] = [];
    let count = 0;

    if (settings.charge_day === weekday) {
      const todo = mine.filter(notToday);
      const stale = todo.filter((i) => ['stale', 'never'].includes(chargeState(i, settings.stale_days)));
      if (todo.length) {
        count += todo.length;
        lines.push(`It's charging day (${WEEKDAYS[weekday]}). ${todo.length} batter${todo.length === 1 ? 'y needs' : 'ies need'} to be charged and marked today.`);
        if (stale.length) lines.push(`Not charged in over ${settings.stale_days} days: ${list(stale)}.`);
      }
    }

    if (settings.remind_before_booking) {
      const { data: bookings } = await db.from('inv_bookings').select('id, title, starts_at')
        .eq('org_id', org).in('status', ['hold', 'confirmed'])
        .gte('starts_at', new Date(Date.now() - 864e5).toISOString()).lte('starts_at', new Date(Date.now() + 3 * 864e5).toISOString());
      for (const b of ((bookings as { id: string; title: string; starts_at: string }[]) ?? []).filter((x) => teamDate(x.starts_at) === tomorrow)) {
        const { data: bi } = await db.from('inv_booking_items').select('item_id').eq('booking_id', b.id).eq('active', true);
        const ids = new Set(((bi as { item_id: string }[]) ?? []).map((r) => r.item_id));
        const todo = mine.filter((i) => ids.has(i.id) && notToday(i));
        if (todo.length) {
          count += todo.length;
          lines.push(`${b.title} starts tomorrow. Charge and mark today: ${list(todo)}.`);
        }
      }
    }

    if (!count) { results[org] = 'nothing to charge'; continue; }
    const to = await recipients(db, org, settings);
    if (!to.length) { results[org] = 'no one to mail'; continue; }
    const title = evening ? 'Still not marked charged' : 'Batteries to charge today';
    const mail = chargeMail({
      brand: 'Northem Gear', title,
      lines: evening ? ['Some batteries are still not marked as charged today.', ...lines] : lines,
      url: `${env.portalUrl.replace(/\/$/, '')}/inventory/charging`,
    });
    results[org] = await sendMail({ to, ...mail });
  }
  return NextResponse.json({ today, weekday, round: evening ? 'evening' : 'morning', results });
}

const list = (xs: Item[]) => {
  const shown = xs.slice(0, 12).map((i) => `${i.code} ${i.name}`).join(', ');
  return xs.length > 12 ? `${shown} and ${xs.length - 12} more` : shown;
};

/** The team's chosen addresses, or everyone who may manage gear. */
async function recipients(db: ReturnType<typeof supabaseAdmin>, org: string, settings: InvSettings) {
  if (settings.remind_emails.length) return settings.remind_emails;
  const { data: perms } = await db.from('role_permissions').select('role').eq('org_id', org).eq('perm', 'inventory.manage');
  const roles = ['owner', ...((perms as { role: string }[]) ?? []).map((p) => p.role)];
  const { data: members } = await db.from('org_members').select('user_id').eq('org_id', org).eq('status', 'active').in('role', roles);
  const emails: string[] = [];
  for (const m of ((members as { user_id: string }[]) ?? []).slice(0, 30)) {
    const { data } = await db.auth.admin.getUserById(m.user_id);
    if (data?.user?.email) emails.push(data.user.email);
  }
  return emails;
}
