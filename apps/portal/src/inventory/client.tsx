'use client';
import { shrink } from './shrink';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/** Sub-navigation for the gear pages. */
export function GearTabs({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  const active = [...items].sort((a, b) => b.href.length - a.href.length).find((i) => path === i.href || path.startsWith(i.href + '/'))?.href;
  return (
    <nav className="tabs inv-tabs" aria-label="Gear">
      {items.map((i) => <a key={i.href} href={i.href} aria-current={i.href === active ? 'page' : undefined}>{i.label}</a>)}
    </nav>
  );
}

const toLocal = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

/**
 * A date and time in the person's own zone. The visible field is local; the
 * hidden one carries the exact instant (ISO) so the server never guesses.
 */
export function DateTimeField({ name, label, defaultValue, required, hint }: { name: string; label: string; defaultValue?: string; required?: boolean; hint?: string }) {
  const [local, setLocal] = useState('');
  useEffect(() => { if (defaultValue) setLocal(toLocal(defaultValue)); }, [defaultValue]);
  const iso = local ? new Date(local).toISOString() : '';
  return (
    <div className="field">
      <label htmlFor={`${name}-local`}>{label}</label>
      <input id={`${name}-local`} type="datetime-local" value={local} required={required} onChange={(e) => setLocal(e.target.value)} />
      <input type="hidden" name={name} value={iso} />
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}

/**
 * Fills hidden lat/lng inputs in the surrounding form with the device's
 * position. Remembers the choice on this device.
 */
export function LocateFields({ label = 'Add my location', auto }: { label?: string; auto?: boolean }) {
  const [on, setOn] = useState(false);
  const [pos, setPos] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let want = Boolean(auto);
    try { const v = localStorage.getItem('inv-locate'); if (v != null) want = v === '1'; } catch { /* private mode */ }
    setOn(want);
  }, [auto]);
  useEffect(() => {
    try { localStorage.setItem('inv-locate', on ? '1' : '0'); } catch { /* ignore */ }
    if (!on) { setPos(null); setMsg(''); return; }
    if (!('geolocation' in navigator)) { setMsg('This device cannot share a location.'); return; }
    setMsg('Finding you…');
    const id = navigator.geolocation.watchPosition(
      (p) => { setPos({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }); setMsg(`Within ${Math.round(p.coords.accuracy)} m`); },
      () => setMsg('Location is blocked. Allow it in the browser to pin gear.'),
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 20000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [on]);
  return (
    <div className="inv-locate">
      <label className="check"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} /> {label}</label>
      {msg ? <small className="faint">{msg}</small> : null}
      <input type="hidden" name="lat" value={pos?.lat ?? ''} />
      <input type="hidden" name="lng" value={pos?.lng ?? ''} />
      <input type="hidden" name="accuracy" value={pos?.acc ?? ''} />
    </div>
  );
}

export function PrintButton({ children = 'Print', className = 'btn btn-primary' }: { children?: ReactNode; className?: string }) {
  return <button type="button" className={className} onClick={() => window.print()}>{children}</button>;
}

/** Ticks every checkbox named `name` in the same form. */
export function CheckAll({ name, label = 'All' }: { name: string; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <label className="check small">
      <input ref={ref} type="checkbox" onChange={(e) => {
        const form = ref.current?.form;
        form?.querySelectorAll<HTMLInputElement>(`input[type=checkbox][name="${name}"]:not(:disabled)`).forEach((c) => { c.checked = e.target.checked; });
      }} /> {label}
    </label>
  );
}

/** Copies text, for share links and codes. */
export function CopyButton({ text, children = 'Copy' }: { text: string; children?: ReactNode }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn-sm" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* ignore */ }
    }}>{done ? 'Copied' : children}</button>
  );
}

/**
 * Opens and closes a set's contents in the gear list. Rows carry
 * data-parent (their set) and data-anc (every set above them), so closing a
 * set hides everything inside it, however deep.
 */
export function SetToggle({ id, count }: { id: string; count: number }) {
  return (
    <button type="button" className="inv-set-toggle" data-set-toggle={id} aria-expanded="false"
      onClick={(e) => {
        const btn = e.currentTarget;
        const table = btn.closest('table');
        if (!table) return;
        const open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', String(open));
        if (open) table.querySelectorAll<HTMLElement>(`tr[data-parent="${id}"]`).forEach((r) => { r.hidden = false; });
        else table.querySelectorAll<HTMLElement>(`tr[data-anc~="${id}"]`).forEach((r) => {
          r.hidden = true;
          r.querySelectorAll('[data-set-toggle]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
        });
      }}>
      <span aria-hidden>▸</span> {count} inside
    </button>
  );
}

/**
 * A photo picker that shrinks the chosen photos before the form sends them
 * (see shrink.ts). Same name and attributes as a plain file input.
 */
export function PhotoInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input {...props} type="file" accept="image/*" onChange={async (e) => {
      const input = e.currentTarget;
      const files = Array.from(input.files ?? []);
      if (!files.length || typeof DataTransfer === 'undefined') return;
      // Hold the form's buttons until the photos are small, or the big originals get sent.
      const buttons = Array.from(input.form?.querySelectorAll<HTMLButtonElement>('button[type=submit], button:not([type])') ?? []);
      buttons.forEach((b) => { b.disabled = true; });
      try {
        const dt = new DataTransfer();
        for (const f of files.slice(0, 12)) dt.items.add(await shrink(f));   // one at a time: phones run out of memory decoding several at once
        input.files = dt.files;
      } finally { buttons.forEach((b) => { b.disabled = false; }); }
    }} />
  );
}
