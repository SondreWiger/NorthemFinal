// Gear inventory: codes, labels and the shapes the portal reads.
// The rules live in supabase/migrations/0011_inventory.sql.

export type InvState = 'in' | 'out' | 'repair' | 'lost' | 'retired';
export type InvCondition = 'new' | 'good' | 'worn' | 'damaged' | 'broken';
export type InvStatus = 'available' | 'booked' | 'out' | 'overdue' | 'repair' | 'lost' | 'retired';
export type InvBookingStatus = 'hold' | 'confirmed' | 'out' | 'returned' | 'cancelled';
/** none, a battery itself, or gear with a built-in battery that needs charging. */
export type InvPower = 'none' | 'battery' | 'powered';
export const INV_POWER: InvPower[] = ['none', 'battery', 'powered'];
export const POWER_LABEL: Record<InvPower, string> = { none: 'No battery', battery: 'Battery', powered: 'Battery powered' };

export const INV_STATES: InvState[] = ['in', 'out', 'repair', 'lost', 'retired'];
export const INV_CONDITIONS: InvCondition[] = ['new', 'good', 'worn', 'damaged', 'broken'];

export const STATUS_LABEL: Record<InvStatus, string> = {
  available: 'Available', booked: 'Booked now', out: 'Out', overdue: 'Overdue', repair: 'In repair', lost: 'Lost', retired: 'Retired',
};
export const STATUS_BADGE: Record<InvStatus, string> = {
  available: 'badge-ok', booked: 'badge-info', out: 'badge-accent', overdue: 'badge-bad', repair: 'badge-warn', lost: 'badge-bad', retired: '',
};
export const CONDITION_LABEL: Record<InvCondition, string> = { new: 'New', good: 'Good', worn: 'Worn', damaged: 'Damaged', broken: 'Broken' };
export const BOOKING_LABEL: Record<InvBookingStatus, string> = {
  hold: 'On hold', confirmed: 'Confirmed', out: 'Out', returned: 'Returned', cancelled: 'Cancelled',
};

export interface InvCategory { org_id: string; code: number; name: string; icon: string | null }
export interface InvKit {
  id: string; org_id: string; code: number; name: string; description: string | null; color: string | null;
  home_place_id: string | null; cover_path: string | null;
}
export interface InvPlace { id: string; org_id: string; name: string; address: string | null; lat: number; lng: number; radius_m: number; is_base: boolean }

export interface InvItem {
  id: string; org_id: string; kit_code: number; category_code: number; item_no: number; code: string;
  name: string; brand: string | null; model: string | null; serial: string | null; description: string | null; tags: string[];
  state: InvState; condition: InvCondition; holder_id: string | null; holder_note: string | null;
  project_id: string | null; booking_id: string | null;
  value_nok: number | null; purchased_at: string | null; warranty_until: string | null; cover_path: string | null;
  last_seen_at: string | null; last_lat: number | null; last_lng: number | null; last_place: string | null;
  label_printed_at: string | null; label_code: string | null;
  /** The set this item is packed in (a DJI Mic 2 case holding its transmitters). */
  parent_id: string | null;
  power: InvPower; charged_at: string | null;
  created_at: string; updated_at: string;
}
/** A row of the inv_items_v view. */
export interface InvItemRow extends InvItem {
  kit_name: string; kit_color: string | null; category_name: string; category_icon: string | null;
  project_title: string | null; holder_name: string | null;
  current_booking_id: string | null; current_booking_title: string | null; current_booking_ends: string | null;
  next_booking_id: string | null; next_booking_title: string | null; next_booking_starts: string | null;
  out_booking_title: string | null; out_booking_ends: string | null;
  status: InvStatus;
  needs_label: boolean;
  parent_code: string | null; parent_name: string | null; child_count: number;
}
export interface InvBooking {
  id: string; org_id: string; title: string; project_id: string | null; starts_at: string; ends_at: string;
  status: InvBookingStatus; booked_by: string | null; contact_id: string | null; notes: string | null; created_at: string;
}
export interface InvLog {
  id: number; item_id: string | null; kind: string; message: string | null; data: Record<string, unknown>;
  actor_id: string | null; project_id: string | null; booking_id: string | null; at: string;
}
export interface InvSighting { id: number; item_id: string; lat: number; lng: number; accuracy_m: number | null; label: string | null; source: string; user_id: string | null; at: string }

export const LOG_LABEL: Record<string, string> = {
  created: 'Added', edited: 'Edited', moved: 'New code', state: 'Status', condition: 'Condition', assigned: 'Assigned to',
  checkout: 'Checked out', checkin: 'Checked in', handover: 'Handed over', booked: 'Booked', unbooked: 'Removed from booking',
  note: 'Note', damage: 'Damage reported', repaired: 'Repaired', lost: 'Reported lost', found: 'Found', photo: 'Photo added',
  located: 'Located', audit_found: 'Kit check: here', audit_missing: 'Kit check: missing', set: 'Set', charged: 'Charged',
};
export const LOG_GLYPH: Record<string, string> = {
  created: '+', edited: '✎', moved: '⇄', state: '◐', condition: '◑', assigned: '▦', checkout: '↗', checkin: '↙', handover: '⇆',
  booked: '◷', unbooked: '◌', note: '✐', damage: '⚠', repaired: '✓', lost: '?', found: '!', photo: '▣', located: '⌖',
  audit_found: '✓', audit_missing: '✗', set: '▤', charged: 'ϟ',
};

// ---------------------------------------------------------------------------
// Codes: KK C II
// ---------------------------------------------------------------------------

export const pad2 = (n: number) => String(n).padStart(2, '0');
export const kitCode = (kit: number) => pad2(kit);
export const itemCode = (kit: number, category: number, item: number) => `${pad2(kit)}${category}${pad2(item)}`;

/** "01210" -> { kit: 1, category: 2, item: 10 } */
export function splitCode(code: string): { kit: number; category: number; item: number } | null {
  if (!/^\d{5}$/.test(code)) return null;
  return { kit: Number(code.slice(0, 2)), category: Number(code[2]), item: Number(code.slice(3)) };
}

/**
 * What a scanned or typed label means. Labels carry either the bare code
 * ("01210", the smallest QR) or a link to the portal ("…/I/01210"); kit
 * labels carry "K01". Handheld scanners type the same text.
 */
export function parseScan(raw: string): { kind: 'item'; code: string } | { kind: 'kit'; kit: number } | null {
  const t = raw.trim();
  let m = t.match(/(?:^|\/)(?:i\/|inventory\/)?(\d{5})\/?$/i);
  if (m) return { kind: 'item', code: m[1] };
  m = t.match(/(?:^|\/)(?:i\/|inventory\/kits\/)?k-?(\d{1,2})\/?$/i);
  if (m) return { kind: 'kit', kit: Number(m[1]) };
  m = t.match(/(?:^|\/)inventory\/kits\/(\d{1,2})\/?$/i);
  if (m) return { kind: 'kit', kit: Number(m[1]) };
  return null;
}

/**
 * The text a label's QR code holds. Bare codes make a 21×21 QR, the smallest
 * there is. Links are upper-case so the encoder can use the compact
 * alphanumeric mode (25×25); hosts are case-insensitive and the portal accepts
 * /I/ as well as /i/.
 */
export function labelPayload(code: string, mode: 'id' | 'link', portalUrl: string): string {
  if (mode === 'id') return code;
  const host = portalUrl.replace(/\/$/, '');
  return `${host}/I/${code}`.toUpperCase();
}

/** "Kit 01 · Camera · item 10" */
export function describeCode(code: string, kitName?: string, categoryName?: string): string {
  const p = splitCode(code);
  if (!p) return code;
  return `Kit ${pad2(p.kit)}${kitName ? ` ${kitName}` : ''} · ${categoryName ?? `category ${p.category}`} · item ${pad2(p.item)}`;
}

export const nok = (v: number | null | undefined) =>
  v == null ? '' : new Intl.NumberFormat('nb-NO', { style: 'currency', currency: 'NOK', maximumFractionDigits: 0 }).format(Number(v));

// ---------------------------------------------------------------------------
// Label stock. Sizes in millimetres.
// ---------------------------------------------------------------------------

export interface LabelStock {
  id: string; name: string; hint: string;
  w: number; h: number;
  /** Sheet layout, or null for roll / tape printers (one label per page). */
  sheet: null | { page: 'A4' | 'Letter'; cols: number; rows: number; top: number; left: number; gapX: number; gapY: number };
  /** What fits: just the QR + code, or name too. */
  layout: 'micro' | 'row' | 'card' | 'flag';
}

export const LABEL_STOCKS: LabelStock[] = [
  { id: 'micro', name: 'Micro 10 × 10 mm', hint: 'Dots for handles, adapters and batteries. QR and code only.', w: 10, h: 10,
    sheet: { page: 'A4', cols: 15, rows: 22, top: 10, left: 7.5, gapX: 3, gapY: 2.8 }, layout: 'micro' },
  { id: 'tape12', name: '12 mm tape (P-touch, Dymo)', hint: 'One label per page, 12 × 24 mm. Set the printer to 12 mm tape.', w: 24, h: 12,
    sheet: null, layout: 'row' },
  { id: 'flag', name: 'Cable flag 40 × 12 mm', hint: 'Wraps round a cable: the code shows on both sides.', w: 40, h: 12,
    sheet: { page: 'A4', cols: 4, rows: 20, top: 13.5, left: 9, gapX: 8, gapY: 1.5 }, layout: 'flag' },
  { id: 'l7651', name: 'Avery L7651 38.1 × 21.2 mm', hint: '65 per A4 sheet. Good default for bodies, lenses and lights.', w: 38.1, h: 21.2,
    sheet: { page: 'A4', cols: 5, rows: 13, top: 10.7, left: 4.7, gapX: 2.5, gapY: 0 }, layout: 'row' },
  { id: 'l7160', name: 'Avery L7160 63.5 × 38.1 mm', hint: '21 per A4 sheet. For cases and kit lids.', w: 63.5, h: 38.1,
    sheet: { page: 'A4', cols: 3, rows: 7, top: 15.1, left: 7.2, gapX: 2.5, gapY: 0 }, layout: 'card' },
  { id: 'dk62', name: 'Brother QL 62 × 29 mm', hint: 'Label printer roll, one per page.', w: 62, h: 29, sheet: null, layout: 'card' },
];
export const labelStock = (id: string | undefined) => LABEL_STOCKS.find((s) => s.id === id) ?? LABEL_STOCKS[3];

// ---------------------------------------------------------------------------
// Time: shown in the team's zone (Oslo unless ORG_TIMEZONE says otherwise).
// ---------------------------------------------------------------------------

export const INV_TZ = process.env.NEXT_PUBLIC_ORG_TIMEZONE || 'Europe/Oslo';

/** "Tue 3 Dec, 08:00" */
export function when(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-GB', { timeZone: INV_TZ, ...opts });
}

/** "3 Dec 08:00 – 5 Dec 18:00", shorter when both ends are the same day. */
export function range(a: string, b: string) {
  const day = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: INV_TZ });
  const t = (iso: string) => when(iso, { hour: '2-digit', minute: '2-digit' });
  return day(a) === day(b) ? `${when(a)}–${t(b)}` : `${when(a)} – ${when(b)}`;
}

// ---------------------------------------------------------------------------
// Charging: a weekly charging day, a check before shoots, and a stale warning.
// ---------------------------------------------------------------------------

export interface InvSettings { org_id: string; charge_day: number; stale_days: number; remind_before_booking: boolean; remind_emails: string[] }
export const DEFAULT_SETTINGS = { charge_day: 7, stale_days: 21, remind_before_booking: true, remind_emails: [] as string[] };
export const WEEKDAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Today's date ("2026-12-01") and ISO weekday (1 = Monday) in the team's zone. */
export function teamToday(now = new Date()) {
  const date = now.toLocaleDateString('en-CA', { timeZone: INV_TZ });
  const wd = new Date(`${date}T12:00:00Z`).getUTCDay();
  return { date, weekday: wd === 0 ? 7 : wd };
}
/** The team-zone calendar date of an instant. */
export const teamDate = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: INV_TZ });

export type ChargeState = 'none' | 'today' | 'ok' | 'stale' | 'never';
/** today: charged today; ok: within the stale limit; stale: older; never: no charge logged. */
export function chargeState(i: { power: InvPower; charged_at: string | null }, staleDays: number, now = new Date()): ChargeState {
  if (i.power === 'none') return 'none';
  if (!i.charged_at) return 'never';
  if (teamDate(i.charged_at) === teamToday(now).date) return 'today';
  return now.getTime() - new Date(i.charged_at).getTime() > staleDays * 864e5 ? 'stale' : 'ok';
}
export const CHARGE_LABEL: Record<ChargeState, string> = { none: '', today: 'Charged today', ok: 'Charged', stale: 'Needs a charge', never: 'Never logged' };
export const CHARGE_BADGE: Record<ChargeState, string> = { none: '', today: 'badge-ok', ok: 'badge-ok', stale: 'badge-warn', never: 'badge-warn' };

/** "today", "2 d ago", "3 w ago" */
export function timeAgoShort(iso: string, now = new Date()) {
  const d = Math.floor((now.getTime() - new Date(iso).getTime()) / 864e5);
  return d < 1 ? 'today' : d < 14 ? `${d} d ago` : d < 120 ? `${Math.round(d / 7)} w ago` : `${Math.round(d / 30)} mo ago`;
}
