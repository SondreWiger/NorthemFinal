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

/* ------------------------------------------------------------- Meg v2 */

const uuid = (v: string) => (/^[0-9a-f-]{36}$/i.test(v) ? v : null);

/** Patch a few columns of a day row without touching the rest. */
async function patchDay(day: string, patch: Record<string, unknown>) {
  const { db } = await requireOwner();
  const { data } = await db.from('me_days').select('day').eq('day', day).maybeSingle();
  if (data) await db.from('me_days').update(patch).eq('day', day);
  else await db.from('me_days').insert({ day, ...patch });
}

export async function bumpWater(day: string, delta: number) {
  const { db } = await requireOwner();
  if (!isDay(day)) return;
  const { data } = await db.from('me_days').select('water').eq('day', day).maybeSingle();
  await patchDay(day, { water: Math.max(0, Math.min(40, (data?.water ?? 0) + Math.sign(delta))) });
  done();
}

export async function setFeel(day: string, key: 'mood' | 'energy', value: number) {
  if (!isDay(day) || !['mood', 'energy'].includes(key) || !(value >= 1 && value <= 5)) return;
  await patchDay(day, { [key]: Math.round(value) });
  done();
}

export async function addMeal(fd: FormData) {
  const { db } = await requireOwner();
  const kind = str(fd, 'kind', 10), quality = str(fd, 'quality', 10), what = str(fd, 'what', 300);
  if (!['frokost', 'lunsj', 'middag', 'kvelds', 'snack'].includes(kind) || !what) return;
  await db.from('me_meals').insert({
    day: dayOf(fd), at: time(str(fd, 'at', 5)) ?? osloNow().hhmm, kind, what,
    quality: ['bra', 'ok', 'soppel'].includes(quality) ? quality : 'ok', protein_g: int(fd, 'protein_g', 0, 300),
  });
  done();
}

export async function deleteRow(fd: FormData) {
  const { db } = await requireOwner();
  const table = str(fd, 'table', 40), id = uuid(str(fd, 'id', 40));
  if (!id || !['me_meals', 'me_social', 'me_addiction_events'].includes(table)) return;
  await db.from(table).delete().eq('id', id);
  done();
}

export async function addSocial(fd: FormData) {
  const { db } = await requireOwner();
  const kind = str(fd, 'kind', 20);
  if (!['kjaereste', 'venner', 'familie', 'oppfolging', 'annet'].includes(kind)) return;
  await db.from('me_social').insert({
    day: dayOf(fd), kind, who: str(fd, 'who', 120) || null, minutes: int(fd, 'minutes', 0, 1440),
    quality: int(fd, 'quality', 1, 5), planned: str(fd, 'planned', 5) === 'on', note: str(fd, 'note', 1000) || null,
  });
  done();
}

export async function addAddiction(fd: FormData) {
  const { db } = await requireOwner();
  const name = str(fd, 'name', 60);
  if (!name) return;
  const since = str(fd, 'since', 10);
  const color = /^#[0-9a-f]{6}$/i.test(str(fd, 'color', 7)) ? str(fd, 'color', 7) : '#8b6cff';
  await db.from('me_addictions').insert({ name, color, clean_since: isDay(since) ? `${since}T00:00:00+01:00` : new Date().toISOString() });
  done();
}

export async function archiveAddiction(fd: FormData) {
  const { db } = await requireOwner();
  const id = uuid(str(fd, 'id', 40));
  if (id) await db.from('me_addictions').update({ archived: true }).eq('id', id);
  done();
}

/** Log a craving you rode out, or a relapse. A relapse banks the streak and restarts the clock. */
export async function addictionEvent(fd: FormData) {
  const { db } = await requireOwner();
  const id = uuid(str(fd, 'addiction_id', 40)), kind = str(fd, 'kind', 10);
  if (!id || !['urge', 'relapse'].includes(kind)) return;
  await db.from('me_addiction_events').insert({
    addiction_id: id, kind, intensity: int(fd, 'intensity', 1, 5), trigger: str(fd, 'trigger', 80) || null, note: str(fd, 'note', 1000) || null,
  });
  if (kind === 'relapse') {
    const { data: a } = await db.from('me_addictions').select('clean_since, best_days').eq('id', id).maybeSingle();
    if (a) {
      const days = Math.floor((Date.now() - Date.parse(a.clean_since)) / 864e5);
      await db.from('me_addictions').update({ clean_since: new Date().toISOString(), best_days: Math.max(a.best_days, days) }).eq('id', id);
    }
  }
  done();
}

export async function saveScreen(fd: FormData) {
  await requireOwner();
  await patchDay(dayOf(fd), { screen_min: int(fd, 'screen_min', 0, 1440), pickups: int(fd, 'pickups', 0, 2000) });
  done();
}

export async function saveDevice(fd: FormData) {
  const { db } = await requireOwner();
  const row = {
    dumb_from: time(str(fd, 'dumb_from', 5)) ?? '21:15', dumb_until: time(str(fd, 'dumb_until', 5)) ?? '07:15',
    strict: int(fd, 'strict', 1, 3) ?? 2, nag_minutes: int(fd, 'nag_minutes', 2, 120) ?? 10,
    deny_app_removal: str(fd, 'deny_app_removal', 5) === 'on', allow_note: str(fd, 'allow_note', 500) || null,
    updated_at: new Date().toISOString(),
  };
  const { data } = await db.from('me_device').select('user_id').maybeSingle();
  if (data) await db.from('me_device').update(row).not('user_id', 'is', null);
  else await db.from('me_device').insert(row);
  done();
}
