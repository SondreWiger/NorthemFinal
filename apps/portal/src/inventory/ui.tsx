import { STATUS_BADGE, STATUS_LABEL, when, type InvItemRow, type InvStatus } from '@northem/core/inventory';
import { CONDITION_LABEL } from '@northem/core/inventory';

export function StatusBadge({ status }: { status: InvStatus }) {
  return <span className={`badge ${STATUS_BADGE[status] ?? ''}`}>{STATUS_LABEL[status] ?? status}</span>;
}

/** The five digits with the kit, category and item parts set apart. */
export function Code({ code, big }: { code: string; big?: boolean }) {
  return (
    <span className={`inv-code${big ? ' inv-code-big' : ''}`} aria-label={`Code ${code}`}>
      <b>{code.slice(0, 2)}</b><i>{code[2]}</i><b>{code.slice(3)}</b>
    </span>
  );
}

/** One line under an item's name saying where it is or what is next. */
export function whereabouts(i: InvItemRow): string {
  if (i.status === 'overdue') return `With ${i.holder_name ?? i.holder_note ?? 'someone'} · due back ${when(i.out_booking_ends)}`;
  if (i.state === 'out') return `With ${i.holder_name ?? 'someone'}${i.holder_note ? ` (${i.holder_note})` : ''}${i.out_booking_ends ? ` · back ${when(i.out_booking_ends)}` : ''}`;
  if (i.status === 'booked') return `Booked: ${i.current_booking_title ?? ''} · until ${when(i.current_booking_ends)}`;
  if (i.state === 'repair') return `In repair · ${CONDITION_LABEL[i.condition]}`;
  if (i.next_booking_starts) return `Free until ${when(i.next_booking_starts)}`;
  return i.last_place ? `Last seen at ${i.last_place}` : 'Free';
}

export function Thumb({ src, name, size = 44 }: { src?: string | null; name: string; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="inv-thumb" src={src} alt="" width={size} height={size} style={{ width: size, height: size }} />
    : <span className="inv-thumb inv-thumb-empty" aria-hidden style={{ width: size, height: size }}>{name.slice(0, 1).toUpperCase()}</span>;
}
