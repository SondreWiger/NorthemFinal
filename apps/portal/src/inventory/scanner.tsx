'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { STATUS_LABEL, type InvStatus } from '@northem/core/inventory';
import { lookupScan, scanAudit, scanCheck, scanPin, type ScanHit } from '../../app/(app)/inventory/actions';

type Mode = 'look' | 'out' | 'in' | 'locate' | 'audit';
type Entry = { id: string; code: string; name: string; status: string; note?: string; ok?: boolean };
type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

const MODES: { key: Mode; label: string; hint: string }[] = [
  { key: 'look', label: 'Look up', hint: 'Scan a label to open the item.' },
  { key: 'out', label: 'Check out', hint: 'Scan everything you take, then check it all out at once.' },
  { key: 'in', label: 'Check in', hint: 'Scan everything that comes back.' },
  { key: 'locate', label: 'Pin here', hint: 'Scan gear to record that it is where you are.' },
  { key: 'audit', label: 'Check a kit', hint: 'Scan the kit label, then every item in the case. Anything missing is logged.' },
];

/** A short beep and buzz so you know a scan landed without looking. */
function blip(ok = true) {
  try { navigator.vibrate?.(ok ? 30 : [40, 60, 40]); } catch { /* ignore */ }
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = ok ? 1320 : 330; g.gain.value = 0.06; o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + (ok ? 0.07 : 0.18)); o.onended = () => ctx.close();
  } catch { /* ignore */ }
}

export function Scanner({ team, bookings, kits, me, initial }: {
  team: { id: string; name: string }[];
  bookings: { id: string; title: string; when: string }[];
  kits: { code: number; name: string }[];
  me: string;
  initial: { mode?: string; kit?: number; booking?: string };
}) {
  const [mode, setMode] = useState<Mode>((MODES.find((m) => m.key === initial.mode)?.key) ?? 'look');
  const [camera, setCamera] = useState(false);
  const [camErr, setCamErr] = useState('');
  const [typed, setTyped] = useState('');
  const [last, setLast] = useState<{ text: string; tone: 'ok' | 'bad' | 'info'; href?: string } | null>(null);
  const [basket, setBasket] = useState<Entry[]>([]);
  const [auditKit, setAuditKit] = useState<{ code: number; name: string; items: Entry[] } | null>(null);
  const [holder, setHolder] = useState(me);
  const [holderNote, setHolderNote] = useState('');
  const [booking, setBooking] = useState(initial.booking ?? '');
  const [busy, setBusy] = useState(false);
  const [geo, setGeo] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [useGeo, setUseGeo] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const recent = useRef(new Map<string, number>());
  const input = useRef<HTMLInputElement>(null);
  const modeRef = useRef(mode); modeRef.current = mode;
  const kitRef = useRef(auditKit); kitRef.current = auditKit;

  // Location, if the person allows it. Remembered on this device.
  useEffect(() => { try { setUseGeo(localStorage.getItem('inv-locate') === '1'); } catch { /* ignore */ } }, []);
  useEffect(() => {
    try { localStorage.setItem('inv-locate', useGeo ? '1' : '0'); } catch { /* ignore */ }
    if (!useGeo || !('geolocation' in navigator)) { setGeo(null); return; }
    const id = navigator.geolocation.watchPosition((p) => setGeo({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }),
      () => setUseGeo(false), { enableHighAccuracy: true, maximumAge: 30000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [useGeo]);

  const handle = useCallback(async (raw: string) => {
    const now = Date.now();
    if ((recent.current.get(raw) ?? 0) > now - 2500) return;   // the camera sees the same label many times a second
    recent.current.set(raw, now);
    const hit: ScanHit = await lookupScan(raw);
    const m = modeRef.current;
    if (hit.kind === 'none') { blip(false); setLast({ text: `Not a label we know: ${raw.slice(0, 40)}`, tone: 'bad' }); return; }
    if (hit.kind === 'kit') {
      blip();
      if (m === 'audit') {
        setAuditKit({ code: hit.kit.code, name: hit.kit.name, items: hit.items.filter((i) => i.state === 'in' || i.state === 'repair').map((i) => ({ id: i.id, code: i.code, name: i.name, status: i.status, ok: false })) });
        const away = hit.items.filter((i) => i.state !== 'in' && i.state !== 'repair').length;
        setLast({ text: `Checking kit ${String(hit.kit.code).padStart(2, '0')} ${hit.kit.name}: scan each item.${away ? ` ${away} out or lost are not expected.` : ''}`, tone: 'info' });
      } else if (m === 'look') {
        window.location.href = `/inventory/kits/${String(hit.kit.code).padStart(2, '0')}`;
      } else {
        setBasket((b) => [...b, ...hit.items.filter((i) => !b.some((x) => x.id === i.id)).map((i) => ({ id: i.id, code: i.code, name: i.name, status: i.status }))]);
        setLast({ text: `Added kit ${hit.kit.name} (${hit.items.length} items)`, tone: 'ok' });
      }
      return;
    }
    const it = hit.item;
    if (m === 'look') { blip(); window.location.href = `/inventory/${it.code}`; return; }
    if (m === 'audit') {
      const k = kitRef.current;
      if (!k) { blip(false); setLast({ text: 'Scan the kit label first (K and two digits), or pick the kit below.', tone: 'bad' }); return; }
      if (it.kit_code !== k.code) { blip(false); setLast({ text: `${it.code} ${it.name} belongs in kit ${String(it.kit_code).padStart(2, '0')} ${it.kit_name}`, tone: 'bad', href: `/inventory/${it.code}` }); return; }
      blip();
      setAuditKit({ ...k, items: k.items.map((x) => (x.id === it.id ? { ...x, ok: true } : x)) });
      setLast({ text: `${it.code} ${it.name} ✓`, tone: 'ok' });
      return;
    }
    const warn = m === 'out' && (it.state === 'repair' || it.state === 'lost' || it.state === 'retired') ? `Marked ${it.state}` :
      m === 'out' && it.state === 'out' ? `With ${it.holder_name ?? 'someone'}: will be handed over` :
      m === 'out' && it.status === 'booked' ? `Booked: ${it.current_booking_title}` :
      m === 'in' && it.state === 'in' ? 'Already in' : undefined;
    blip(!warn || m === 'out');
    setBasket((b) => (b.some((x) => x.id === it.id) ? b : [{ id: it.id, code: it.code, name: it.name, status: it.status, note: warn }, ...b]));
    setLast({ text: `${it.code} ${it.name}${warn ? ` · ${warn}` : ''}`, tone: warn ? 'info' : 'ok', href: `/inventory/${it.code}` });
  }, []);

  // Camera: the built-in barcode detector where the browser has one, jsQR otherwise.
  useEffect(() => {
    if (!camera) return;
    let stop = false; let stream: MediaStream | null = null; let raf = 0;
    (async () => {
      setCamErr('');
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch { setCamErr('The camera is blocked or missing. Type the code instead, or use a handheld scanner.'); setCamera(false); return; }
      const v = video.current!; v.srcObject = stream; await v.play().catch(() => {});
      const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
      const det: Detector | null = BD ? new BD({ formats: ['qr_code'] }) : null;
      const jsqr = det ? null : (await import('jsqr')).default;
      const c = canvas.current!; const ctx = c.getContext('2d', { willReadFrequently: true })!;
      let lastRun = 0;
      const tick = async (t: number) => {
        if (stop) return;
        if (t - lastRun > 120 && v.readyState >= 2) {
          lastRun = t;
          try {
            if (det) {
              for (const r of await det.detect(v)) if (r.rawValue) void handle(r.rawValue);
            } else if (jsqr) {
              // Scan the middle of the frame at a modest size: tiny labels fill the guide box.
              const s = Math.min(v.videoWidth, v.videoHeight) * 0.7; const sx = (v.videoWidth - s) / 2; const sy = (v.videoHeight - s) / 2;
              c.width = 480; c.height = 480; ctx.drawImage(v, sx, sy, s, s, 0, 0, 480, 480);
              const r = jsqr(ctx.getImageData(0, 0, 480, 480).data, 480, 480, { inversionAttempts: 'dontInvert' });
              if (r?.data) void handle(r.data);
            }
          } catch { /* a bad frame */ }
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })();
    return () => { stop = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [camera, handle]);

  // Handheld scanners type the code and press Enter; keep the field ready.
  useEffect(() => { input.current?.focus(); }, [mode]);

  async function commit() {
    if (!basket.length && mode !== 'audit') return;
    setBusy(true);
    try {
      if (mode === 'out' || mode === 'in') {
        const r = await scanCheck({ ids: basket.map((b) => b.id), action: mode, holder: holder || null, holderNote: holderNote || null, booking: booking || null, lat: geo?.lat, lng: geo?.lng, acc: geo?.acc });
        if (r.error) { setLast({ text: r.error, tone: 'bad' }); return; }
        const bad = r.results.filter((x) => !x.ok);
        setBasket((b) => b.filter((e) => bad.some((x) => x.item_id === e.id)).map((e) => ({ ...e, note: bad.find((x) => x.item_id === e.id)?.message ?? e.note })));
        setLast({ text: `${r.results.length - bad.length} checked ${mode}.${bad.length ? ` ${bad.length} still here: see why below.` : ''}`, tone: bad.length ? 'info' : 'ok' });
      } else if (mode === 'locate') {
        if (!geo) { setLast({ text: 'Turn on location first.', tone: 'bad' }); return; }
        const r = await scanPin({ ids: basket.map((b) => b.id), lat: geo.lat, lng: geo.lng, acc: geo.acc });
        if (r.error) { setLast({ text: r.error, tone: 'bad' }); return; }
        setBasket([]); setLast({ text: `Pinned ${r.count} item${r.count === 1 ? '' : 's'} here.`, tone: 'ok' });
      } else if (mode === 'audit' && auditKit) {
        const r = await scanAudit({ kit: auditKit.code, found: auditKit.items.filter((i) => i.ok).map((i) => i.id), lat: geo?.lat, lng: geo?.lng });
        if (r.error) { setLast({ text: r.error, tone: 'bad' }); return; }
        setLast({ text: r.missing ? `Logged: ${r.found} here, ${r.missing} missing (${r.missingCodes.join(', ')}).` : `All ${r.found} items are here. Logged.`, tone: r.missing ? 'info' : 'ok' });
        setAuditKit(null);
      }
    } finally { setBusy(false); }
  }

  const pickKit = async (code: string) => { if (code !== '') { recent.current.clear(); await handle(`K${code.padStart(2, '0')}`); } };
  useEffect(() => { if (initial.mode === 'audit' && initial.kit != null) void pickKit(String(initial.kit)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const found = auditKit?.items.filter((i) => i.ok).length ?? 0;
  return (
    <div className="inv-scan">
      <div className="inv-modes" role="tablist">
        {MODES.map((m) => (
          <button key={m.key} role="tab" aria-selected={mode === m.key} className={`btn btn-sm${mode === m.key ? ' btn-primary' : ''}`}
            onClick={() => { setMode(m.key); setBasket([]); setLast(null); recent.current.clear(); }}>{m.label}</button>
        ))}
      </div>
      <p className="muted small" style={{ margin: '0 0 12px' }}>{MODES.find((m) => m.key === mode)?.hint}</p>

      <div className="inv-scan-grid">
        <div className="stack">
          <div className={`inv-cam${camera ? ' is-on' : ''}`}>
            <video ref={video} playsInline muted />
            <canvas ref={canvas} hidden />
            {camera ? <span className="inv-cam-guide" aria-hidden /> : (
              <button className="btn btn-primary inv-cam-start" onClick={() => setCamera(true)}>Start camera</button>
            )}
          </div>
          {camera ? <button className="btn btn-sm" onClick={() => setCamera(false)}>Stop camera</button> : null}
          {camErr ? <p className="small" style={{ color: 'var(--bad)', margin: 0 }}>{camErr}</p> : null}
          <form className="row" style={{ gap: 6 }} onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { recent.current.delete(typed.trim()); void handle(typed.trim()); } setTyped(''); }}>
            <input ref={input} className="input inv-type" inputMode="numeric" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)}
              placeholder="Type or scan a code: 01210, K01" aria-label="Code" style={{ flex: 1 }} />
            <button className="btn">Go</button>
          </form>
          <label className="check small"><input type="checkbox" checked={useGeo} onChange={(e) => setUseGeo(e.target.checked)} /> Record where I am{geo ? ` (±${Math.round(geo.acc)} m)` : ''}</label>
        </div>

        <div className="stack">
          {last ? (
            <div className={`notice inv-last inv-last-${last.tone}`} aria-live="polite">
              {last.href ? <a href={last.href}>{last.text}</a> : last.text}
            </div>
          ) : null}

          {mode === 'audit' ? (
            <section className="card">
              {!auditKit ? (
                <div className="field"><label>Or pick the kit</label>
                  <select className="input" defaultValue="" onChange={(e) => pickKit(e.target.value)}>
                    <option value="">Choose…</option>{kits.map((k) => <option key={k.code} value={k.code}>{String(k.code).padStart(2, '0')} {k.name}</option>)}
                  </select></div>
              ) : (
                <>
                  <div className="card-head"><h2>Kit {String(auditKit.code).padStart(2, '0')} {auditKit.name}</h2><strong>{found}/{auditKit.items.length}</strong></div>
                  <div className="inv-progress"><span style={{ width: `${auditKit.items.length ? (found / auditKit.items.length) * 100 : 0}%` }} /></div>
                  <ul className="list">
                    {auditKit.items.map((i) => (
                      <li key={i.id} className={i.ok ? 'inv-ok' : ''}>
                        <span aria-hidden>{i.ok ? '✓' : '○'}</span><span className="grow"><strong>{i.name}</strong><small>{i.code} · {STATUS_LABEL[i.status as InvStatus] ?? i.status}</small></span>
                        {!i.ok ? <button className="btn btn-sm btn-ghost" onClick={() => setAuditKit({ ...auditKit, items: auditKit.items.map((x) => (x.id === i.id ? { ...x, ok: true } : x)) })}>Here</button> : null}
                      </li>
                    ))}
                  </ul>
                  <div className="row" style={{ marginTop: 10 }}>
                    <button className="btn btn-primary" disabled={busy} onClick={commit}>{busy ? 'Saving…' : found === auditKit.items.length ? 'All here: log it' : `Log it (${auditKit.items.length - found} missing)`}</button>
                    <button className="btn btn-ghost" onClick={() => setAuditKit(null)}>Start over</button>
                  </div>
                </>
              )}
            </section>
          ) : mode !== 'look' ? (
            <section className="card">
              <div className="card-head"><h2>{basket.length ? `${basket.length} scanned` : 'Nothing scanned yet'}</h2>{basket.length ? <button className="btn btn-sm btn-ghost" onClick={() => setBasket([])}>Clear</button> : null}</div>
              <ul className="list">
                {basket.map((e) => (
                  <li key={e.id}>
                    <span className="grow"><strong>{e.name}</strong><small>{e.code}{e.note ? ` · ${e.note}` : ''}</small></span>
                    <button className="btn btn-sm btn-ghost" aria-label={`Remove ${e.name}`} onClick={() => setBasket((b) => b.filter((x) => x.id !== e.id))}>✕</button>
                  </li>
                ))}
              </ul>
              {mode === 'out' ? (
                <div className="form-grid" style={{ marginTop: 10 }}>
                  <div className="field"><label>Who takes it</label>
                    <select value={holder} onChange={(e) => setHolder(e.target.value)}>{team.map((m) => <option key={m.id} value={m.id}>{m.id === me ? `Me (${m.name})` : m.name}</option>)}</select></div>
                  <div className="field"><label>Booking</label>
                    <select value={booking} onChange={(e) => setBooking(e.target.value)}>
                      <option value="">Find it for me</option>{bookings.map((b) => <option key={b.id} value={b.id}>{b.title} · {b.when}</option>)}
                    </select></div>
                  <div className="field wide"><label>Outside the team?</label><input value={holderNote} onChange={(e) => setHolderNote(e.target.value)} placeholder="Rental house, client…" /></div>
                </div>
              ) : null}
              {basket.length ? (
                <button className="btn btn-primary" style={{ marginTop: 12 }} disabled={busy || (mode === 'locate' && !geo)} onClick={commit}>
                  {busy ? 'Saving…' : mode === 'out' ? `Check out ${basket.length}` : mode === 'in' ? `Check in ${basket.length}` : geo ? `Pin ${basket.length} here` : 'Turn on location to pin'}
                </button>
              ) : null}
            </section>
          ) : (
            <section className="card"><p className="muted" style={{ margin: 0 }}>Point the camera at a label. Item labels open the item; kit labels open the kit.</p></section>
          )}
        </div>
      </div>
    </div>
  );
}
