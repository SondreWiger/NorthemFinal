'use server';
import { revalidatePath } from 'next/cache';
import { requireOwner } from './guard';
import { METRICS, SESSION_HABIT, SESSION_KINDS } from './content';
import { isDay, monday, osloNow, parseTime } from './time';

const str = (fd: FormData, k: string, max = 2000) => String(fd.get(k) ?? '').trim().slice(0, max);
const int = (fd: FormData, k: string, min: number, max: number) => {
  const v = Number(str(fd, k, 12).replace(',', '.'));
  return str(fd, k, 12) && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : null;
};
const dayOf = (fd: FormData) => { const d = str(fd, 'day', 10); return isDay(d) ? d : osloNow().day; };
const time = (v: string) => (/^\d{1,2}:\d{2}$/.test(v) ? v : null);
const done = () => revalidatePath('/', 'layout');

export async function setCheck(habitId: string, day: string, state: 'done' | 'part' | 'none' | null) {
  const { db } = await requireOwner();
  if (!isDay(day) || !/^[0-9a-f-]{36}$/i.test(habitId)) return { ok: false };
  const r = state
    ? await db.from('me_checks').upsert({ habit_id: habitId, day, state, updated_at: new Date().toISOString() }, { onConflict: 'habit_id,day' })
    : await db.from('me_checks').delete().eq('habit_id', habitId).eq('day', day);
  done();
  return { ok: !r.error };
}

export async function logSession(fd: FormData) {
  const { db } = await requireOwner();
  const kind = str(fd, 'kind', 20);
  if (!SESSION_KINDS.some((k) => k.key === kind)) return;
  const day = dayOf(fd);
  const km = Number(str(fd, 'km', 10).replace(',', '.'));
  await db.from('me_sessions').insert({
    day, kind, minutes: int(fd, 'minutes', 0, 600), km: str(fd, 'km') && Number.isFinite(km) ? km : null,
    plan_key: str(fd, 'plan_key', 60) || null, note: str(fd, 'note', 2000) || null,
  });
  // A logged session ticks its habit for that day (unless it is already ticked).
  const slug = SESSION_HABIT[kind];
  if (slug) {
    const { data: h } = await db.from('me_habits').select('id').eq('slug', slug).maybeSingle();
    if (h) await db.from('me_checks').upsert({ habit_id: h.id, day, state: 'done' }, { onConflict: 'habit_id,day' });
  }
  done();
}

export async function deleteSession(fd: FormData) {
  const { db } = await requireOwner();
  await db.from('me_sessions').delete().eq('id', str(fd, 'id', 40));
  done();
}

export async function logTest(fd: FormData) {
  const { db } = await requireOwner();
  const m = METRICS.find((x) => x.key === str(fd, 'metric', 40));
  if (!m) return;
  const raw = str(fd, 'value', 12);
  const value = m.fmt === 'time' ? parseTime(raw) : Number(raw.replace(',', '.'));
  if (value === null || !Number.isFinite(value) || value < 0) return;
  await db.from('me_tests').insert({ day: dayOf(fd), metric: m.key, value, note: str(fd, 'note', 500) || null });
  done();
}

export async function deleteTest(fd: FormData) {
  const { db } = await requireOwner();
  await db.from('me_tests').delete().eq('id', str(fd, 'id', 40));
  done();
}

export async function saveDay(fd: FormData) {
  const { db } = await requireOwner();
  const phone = str(fd, 'phone_free', 5);
  await db.from('me_days').upsert({
    day: dayOf(fd), bed_at: time(str(fd, 'bed_at', 5)), up_at: time(str(fd, 'up_at', 5)),
    school_min: int(fd, 'school_min', 0, 960), phone_free: phone === '' ? null : phone === 'ja',
  }, { onConflict: 'user_id,day' });
  done();
}

/** Rule 1.4: write the keywords down, then shut down. Appends to the day's note. */
export async function saveShutdown(fd: FormData) {
  const { db } = await requireOwner();
  const text = str(fd, 'note', 1500);
  if (!text) return;
  const { day, hhmm } = osloNow();
  const { data } = await db.from('me_days').select('note').eq('day', day).maybeSingle();
  const note = [data?.note, `[${hhmm}] ${text}`].filter(Boolean).join('\n').slice(-4000);
  await db.from('me_days').upsert({ day, note }, { onConflict: 'user_id,day' });
  done();
}

export async function saveReport(fd: FormData) {
  const { db } = await requireOwner();
  const w = str(fd, 'week', 10);
  await db.from('me_reports').upsert({
    week: isDay(w) ? monday(w) : monday(osloNow().day),
    sleep: int(fd, 'sleep', 1, 10), training: int(fd, 'training', 1, 10), school: int(fd, 'school', 1, 10),
    relationship: int(fd, 'relationship', 1, 10), motivation: int(fd, 'motivation', 1, 10),
    note: str(fd, 'note', 4000) || null, updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,week' });
  done();
}

export async function setGoal(fd: FormData) {
  const { db } = await requireOwner();
  const goal = str(fd, 'goal', 10);
  if (!['delta', '330', 'begge'].includes(goal)) return;
  await db.from('me_profile').update({ goal, updated_at: new Date().toISOString() }).not('user_id', 'is', null);
  done();
}

export async function setPlanStart(fd: FormData) {
  const { db } = await requireOwner();
  const d = str(fd, 'plan_start', 10);
  if (!isDay(d)) return;
  await db.from('me_profile').update({ plan_start: monday(d), updated_at: new Date().toISOString() }).not('user_id', 'is', null);
  done();
}
