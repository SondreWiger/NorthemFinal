import 'server-only';
import { cache } from 'react';
import { requireOwner } from './guard';
import { CYCLE_WEEKS, DEFAULT_HABITS, METRICS, PLAN, type GoalKey } from './content';
import { addDays, daysBetween, dow, monday, osloNow } from './time';

export type Habit = { id: string; slug: string; name: string; color: string; weekly_target: number | null; sort: number };
export type CheckState = 'done' | 'part' | 'none';
export type Check = { habit_id: string; day: string; state: CheckState };
export type Session = { id: string; day: string; kind: string; minutes: number | null; km: number | null; plan_key: string | null; note: string | null };
export type Test = { id: string; day: string; metric: string; value: number; note: string | null };
export type Day = { day: string; bed_at: string | null; up_at: string | null; school_min: number | null; phone_free: boolean | null; note: string | null; water: number | null; mood: number | null; energy: number | null; screen_min: number | null; pickups: number | null };
export type Meal = { id: string; day: string; at: string | null; kind: string; what: string; quality: 'bra' | 'ok' | 'soppel'; protein_g: number | null };
export type Addiction = { id: string; name: string; color: string; clean_since: string; best_days: number };
export type AddictionEvent = { id: string; addiction_id: string; at: string; kind: 'urge' | 'relapse'; intensity: number | null; trigger: string | null; note: string | null };
export type Social = { id: string; day: string; kind: string; who: string | null; minutes: number | null; quality: number | null; planned: boolean; note: string | null };
export type Device = { dumb_from: string; dumb_until: string; strict: number; nag_minutes: number; deny_app_removal: boolean; allow_note: string | null; updated_at: string };
export type DeviceEvent = { id: string; at: string; kind: string; detail: Record<string, unknown> };
export type Report = { week: string; sleep: number | null; training: number | null; school: number | null; relationship: number | null; motivation: number | null; note: string | null };
export type Profile = { goal: GoalKey | 'begge'; plan_start: string };

/** Owner session plus profile and habits, creating the defaults on the first visit. */
export const base = cache(async () => {
  const o = await requireOwner();
  let { data: profile } = await o.db.from('me_profile').select('goal, plan_start').maybeSingle();
  if (!profile) {
    await o.db.from('me_profile').insert({ plan_start: monday(osloNow().day) });
    profile = { goal: 'begge', plan_start: monday(osloNow().day) };
  }
  let { data: habits } = await o.db.from('me_habits').select('id, slug, name, color, weekly_target, sort').eq('archived', false).order('sort');
  if (!habits?.length) {
    await o.db.from('me_habits').upsert(DEFAULT_HABITS.map((h) => ({ ...h })), { onConflict: 'user_id,slug', ignoreDuplicates: true });
    ({ data: habits } = await o.db.from('me_habits').select('id, slug, name, color, weekly_target, sort').eq('archived', false).order('sort'));
  }
  return { ...o, profile: profile as Profile, habits: (habits ?? []) as Habit[], now: osloNow() };
});

export async function checks(from: string, to: string) {
  const { db } = await requireOwner();
  const { data } = await db.from('me_checks').select('habit_id, day, state').gte('day', from).lte('day', to);
  return (data ?? []) as Check[];
}
export async function sessions(from: string, to: string) {
  const { db } = await requireOwner();
  const { data } = await db.from('me_sessions').select('id, day, kind, minutes, km, plan_key, note').gte('day', from).lte('day', to).order('day', { ascending: false }).order('created_at', { ascending: false });
  return (data ?? []).map((s) => ({ ...s, km: s.km === null ? null : Number(s.km) })) as Session[];
}
export async function tests() {
  const { db } = await requireOwner();
  const { data } = await db.from('me_tests').select('id, day, metric, value, note').order('day', { ascending: false }).order('created_at', { ascending: false }).limit(500);
  return (data ?? []).map((t) => ({ ...t, value: Number(t.value) })) as Test[];
}
const DAY_COLS = 'day, bed_at, up_at, school_min, phone_free, note, water, mood, energy, screen_min, pickups';
export async function dayLog(day: string) {
  const { db } = await requireOwner();
  const { data } = await db.from('me_days').select(DAY_COLS).eq('day', day).maybeSingle();
  return (data as Day | null);
}
export async function days(from: string, to: string) {
  const { db } = await requireOwner();
  const { data } = await db.from('me_days').select(DAY_COLS).gte('day', from).lte('day', to);
  return (data ?? []) as Day[];
}
export async function reports() {
  const { db } = await requireOwner();
  const { data } = await db.from('me_reports').select('week, sleep, training, school, relationship, motivation, note').order('week', { ascending: false }).limit(60);
  return (data ?? []) as Report[];
}

/** Best result per metric (lowest time, highest count) with the date it was set. */
export function bests(list: Test[]) {
  const out = new Map<string, Test>();
  for (const t of list) {
    const m = METRICS.find((x) => x.key === t.metric); const b = out.get(t.metric);
    if (!b || (m?.lower ? t.value < b.value : t.value > b.value)) out.set(t.metric, t);
  }
  return out;
}

/** Where today falls in the repeating 20 week plan. */
export function planFor(day: string, planStart: string) {
  const since = Math.max(0, daysBetween(monday(planStart), day));
  const week = (Math.floor(since / 7) % CYCLE_WEEKS) + 1;
  const round = Math.floor(since / 7 / CYCLE_WEEKS) + 1;
  const phase = PLAN.find((p) => week >= p.weeks[0] && week <= p.weeks[1]) ?? PLAN[0]!;
  return { week, round, phase, today: phase.days[dow(day)]!, key: `${phase.key}-${week}-${dow(day)}` };
}

/** Training this week vs rule 3: 5 days, 3 runs, 2 strength. */
export function weekStatus(list: Session[], day: string) {
  const from = monday(day); const to = addDays(from, 6);
  const wk = list.filter((s) => s.day >= from && s.day <= to);
  return {
    days: new Set(wk.map((s) => s.day)).size,
    runs: wk.filter((s) => s.kind === 'lop').length,
    strength: wk.filter((s) => s.kind === 'styrke').length,
    swims: wk.filter((s) => s.kind === 'svom').length,
  };
}

export async function meals(from: string, to: string) {
  const { db } = await requireOwner();
  const { data } = await db.from('me_meals').select('id, day, at, kind, what, quality, protein_g').gte('day', from).lte('day', to).order('day', { ascending: false }).order('at', { ascending: true });
  return (data ?? []) as Meal[];
}
export async function addictions() {
  const { db } = await requireOwner();
  const { data } = await db.from('me_addictions').select('id, name, color, clean_since, best_days').eq('archived', false).order('sort').order('created_at');
  return (data ?? []) as Addiction[];
}
export async function addictionEvents(limit = 200) {
  const { db } = await requireOwner();
  const { data } = await db.from('me_addiction_events').select('id, addiction_id, at, kind, intensity, trigger, note').order('at', { ascending: false }).limit(limit);
  return (data ?? []) as AddictionEvent[];
}
export async function social(from: string, to: string) {
  const { db } = await requireOwner();
  const { data } = await db.from('me_social').select('id, day, kind, who, minutes, quality, planned, note').gte('day', from).lte('day', to).order('day', { ascending: false }).order('created_at', { ascending: false });
  return (data ?? []) as Social[];
}
export async function device() {
  const { db } = await requireOwner();
  const { data } = await db.from('me_device').select('dumb_from, dumb_until, strict, nag_minutes, deny_app_removal, allow_note, updated_at').maybeSingle();
  return (data as Device | null) ?? { dumb_from: '21:15', dumb_until: '07:15', strict: 2, nag_minutes: 10, deny_app_removal: true, allow_note: null, updated_at: '' };
}
export async function deviceEvents(limit = 30) {
  const { db } = await requireOwner();
  const { data } = await db.from('me_device_events').select('id, at, kind, detail').order('at', { ascending: false }).limit(limit);
  return (data ?? []) as DeviceEvent[];
}

/** Whole days since a timestamp. */
export const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 864e5));
