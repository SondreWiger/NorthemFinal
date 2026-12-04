// All dates are Oslo calendar days as 'YYYY-MM-DD' strings, so a check made at
// 00:30 lands on the right day whatever the server's time zone is.
const TZ = 'Europe/Oslo';

export function osloNow(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' })
    .formatToParts(d).map((x) => [x.type, x.value]));
  const day = `${p.year}-${p.month}-${p.day}`;
  const minutes = Number(p.hour) * 60 + Number(p.minute);
  return { day, minutes, hhmm: `${p.hour}:${p.minute}`, weekday: dow(day) };
}

/** Monday = 0 … Sunday = 6. */
export function dow(day: string) { return (new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7; }
export function addDays(day: string, n: number) {
  const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
}
export function daysBetween(a: string, b: string) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5); }
export const monday = (day: string) => addDays(day, -dow(day));
export const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

const MON = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'des'];
const WD = ['mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag', 'søndag'];
export const monthShort = (day: string) => MON[Number(day.slice(5, 7)) - 1]!;
export const weekdayName = (day: string) => WD[dow(day)]!;
export const pretty = (day: string) => `${weekdayName(day)} ${Number(day.slice(8))}. ${monthShort(day)}`;

export function isoWeek(day: string) {
  const t = new Date(day + 'T12:00:00Z'); const n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n);
  const y = Date.UTC(t.getUTCFullYear(), 0, 1); return Math.floor((t.getTime() - y) / 864e5 / 7) + 1;
}

export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
/** "12:30" or "750" -> seconds. */
export function parseTime(v: string): number | null {
  const m = v.trim().match(/^(\d{1,3})(?:[:.,](\d{1,2}))?$/);
  if (!m) return null;
  return m[2] !== undefined ? Number(m[1]) * 60 + Number(m[2]) : Number(m[1]);
}
