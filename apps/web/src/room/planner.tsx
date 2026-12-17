'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Plan, type Pt, type Sel, type Item, add, dir, emptyPlan, fmtArea, fmtM, moveVertex, mul, parsePlan, polyArea, uid, wallLen, clampAt } from './model';
import { CATALOG, entry, makeItem, samplePlan } from './catalog';
import { Plan2D, type Tool } from './plan2d';
import { View3D } from './view3d';
import { Symbol } from './symbols';

const KEY = 'northem-room:plan:v1';
type Mode = '2d' | 'split' | '3d';

const TOOLS: { id: Tool; label: string; key: string; icon: React.ReactNode }[] = [
  { id: 'select', label: 'Select', key: 'V', icon: <path d="M4 3l9 4.5-4 1.2L7.5 13z" /> },
  { id: 'wall', label: 'Wall', key: 'W', icon: <path d="M2 12L14 4" strokeWidth={3} /> },
  { id: 'room', label: 'Room', key: 'R', icon: <rect x={2.5} y={3.5} width={11} height={9} strokeWidth={2} /> },
  { id: 'door', label: 'Door', key: 'D', icon: <><path d="M3 13h10" strokeWidth={2} /><path d="M4 13V4a9 9 0 019 9" /></> },
  { id: 'window', label: 'Window', key: 'N', icon: <><rect x={2} y={6} width={12} height={4} /><path d="M2 8h12M8 6v4" /></> },
  { id: 'measure', label: 'Measure', key: 'M', icon: <><path d="M2 11l9-9 3 3-9 9z" /><path d="M5 8l1.5 1.5M7 6l1.5 1.5M9 4l1.5 1.5" /></> },
];

const SWATCHES = ['#e9e8e6', '#d8d3ca', '#a58a6a', '#7d7a74', '#55524d', '#3b3a38', '#2c2c2e', '#4f6b4a', '#6b7f8c', '#b5654a'];

export function Planner() {
  const [plan, setPlan] = useState<Plan>(samplePlan);
  const [past, setPast] = useState<Plan[]>([]);
  const [future, setFuture] = useState<Plan[]>([]);
  const [sel, setSel] = useState<Sel>(null);
  const [tool, setTool] = useState<Tool>('select');
  const [mode, setMode] = useState<Mode>('split');
  const [snap, setSnap] = useState(5);
  const [dims, setDims] = useState(true);
  const [cut, setCut] = useState(true);
  const [fitKey, setFitKey] = useState(0);
  const [cursor, setCursor] = useState<Pt | null>(null);
  const [query, setQuery] = useState('');
  const [saved, setSaved] = useState<'idle' | 'saved'>('idle');
  const planRef = useRef(plan); planRef.current = plan;
  const loaded = useRef(false);
  const file = useRef<HTMLInputElement>(null);
  const [mounted, setMounted] = useState(false);

  // Load the last plan from this browser; keep saving as you work.
  useEffect(() => {
    try { const p = parsePlan(JSON.parse(localStorage.getItem(KEY) ?? 'null')); if (p) { setPlan(p); setFitKey((k) => k + 1); } } catch {}
    loaded.current = true;
    setMounted(true);
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(plan)); setSaved('saved'); } catch {} }, 400);
    return () => clearTimeout(t);
  }, [plan]);

  const checkpoint = useCallback(() => { setPast((p) => [...p.slice(-99), planRef.current]); setFuture([]); }, []);
  const commit = useCallback((next: Plan) => { checkpoint(); setPlan(next); }, [checkpoint]);
  const undo = useCallback(() => setPast((p) => { if (!p.length) return p; setFuture((f) => [planRef.current, ...f]); setPlan(p[p.length - 1]!); return p.slice(0, -1); }), []);
  const redo = useCallback(() => setFuture((f) => { if (!f.length) return f; setPast((p) => [...p, planRef.current]); setPlan(f[0]!); return f.slice(1); }), []);

  const remove = useCallback((s: Sel) => {
    if (!s) return;
    const p = planRef.current;
    if (s.type === 'item') commit({ ...p, items: p.items.filter((i) => i.id !== s.id) });
    if (s.type === 'opening') commit({ ...p, openings: p.openings.filter((o) => o.id !== s.id) });
    if (s.type === 'wall') commit({ ...p, walls: p.walls.filter((w) => w.id !== s.id), openings: p.openings.filter((o) => o.wall !== s.id) });
    if (s.type === 'room') commit({ ...p, rooms: p.rooms.filter((r) => r.id !== s.id) });
    setSel(null);
  }, [commit]);

  const duplicate = useCallback(() => {
    if (sel?.type !== 'item') return;
    const p = planRef.current, it = p.items.find((i) => i.id === sel.id); if (!it) return;
    const copy = { ...it, id: uid(), x: it.x + 20, y: it.y + 20 };
    commit({ ...p, items: [...p.items, copy] }); setSel({ type: 'item', id: copy.id });
  }, [sel, commit]);

  const patchItem = useCallback((id: string, patch: Partial<Item>, live = false) => {
    const p = planRef.current, next = { ...p, items: p.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) };
    if (live) setPlan(next); else commit(next);
  }, [commit]);

  // ---------- keyboard ----------
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable]')) return;
      const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
      if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && k === 'y') { e.preventDefault(); redo(); return; }
      if (mod && k === 'd') { e.preventDefault(); duplicate(); return; }
      if (mod) return;
      if (k === 'backspace' || k === 'delete') { e.preventDefault(); remove(sel); return; }
      if (k === 'escape') { setSel(null); setTool('select'); return; }
      const tl = TOOLS.find((x) => x.key.toLowerCase() === k); if (tl) { setTool(tl.id); return; }
      if (k === 'f') { setFitKey((n) => n + 1); return; }
      if (k === '1') setMode('2d'); if (k === '2') setMode('split'); if (k === '3') setMode('3d');
      if (sel?.type === 'item') {
        const it = planRef.current.items.find((i) => i.id === sel.id); if (!it) return;
        if (k === 'q' || k === 'e' || k === '[' || k === ']') { const step = e.shiftKey ? 90 : 15, sgn = k === 'q' || k === '[' ? -1 : 1; patchItem(it.id, { rot: (((it.rot + sgn * step) % 360) + 360) % 360 }); }
        const nudge = e.shiftKey ? 10 : 1;
        const mv: Record<string, Pt> = { arrowleft: { x: -nudge, y: 0 }, arrowright: { x: nudge, y: 0 }, arrowup: { x: 0, y: -nudge }, arrowdown: { x: 0, y: nudge } };
        if (mv[k]) { e.preventDefault(); patchItem(it.id, { x: it.x + mv[k].x, y: it.y + mv[k].y }); }
      }
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, [sel, undo, redo, remove, duplicate, patchItem]);

  // ---------- file ----------
  const download = () => {
    const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `${plan.name.replace(/[^\w\- ]+/g, '').trim() || 'plan'}.room.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const open = async (f: File) => {
    try { const p = parsePlan(JSON.parse(await f.text())); if (!p) throw new Error(); commit(p); setSel(null); setFitKey((k) => k + 1); }
    catch { alert('That file is not a Room plan.'); }
  };
  const replace = (p: Plan) => { commit(p); setSel(null); setFitKey((k) => k + 1); setTool(p.walls.length ? 'select' : 'room'); };

  const stats = useMemo(() => ({
    area: plan.rooms.reduce((s, r) => s + polyArea(r.pts), 0),
    wallLen: plan.walls.reduce((s, w) => s + wallLen(w), 0),
  }), [plan]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = CATALOG.filter((c) => !q || `${c.name} ${c.group} ${c.tags ?? ''}`.toLowerCase().includes(q));
    return [...new Set(list.map((c) => c.group))].map((g) => ({ g, items: list.filter((c) => c.group === g) }));
  }, [query]);

  const addAtCentre = (kind: string) => {
    const r = plan.rooms[0];
    const c = r ? r.pts.reduce((s, p) => ({ x: s.x + p.x / r.pts.length, y: s.y + p.y / r.pts.length }), { x: 0, y: 0 }) : { x: 0, y: 0 };
    const it = makeItem(kind, Math.round(c.x / 5) * 5, Math.round(c.y / 5) * 5);
    commit({ ...plan, items: [...plan.items, it] }); setSel({ type: 'item', id: it.id }); setTool('select');
  };

  // The plan lives in this browser, so the editor renders on the client only.
  if (!mounted) return <div className="rp-app" />;

  return (
    <div className="rp-app">
      <header className="rp-top">
        <a className="rp-brand" href="/" aria-label="Room"><RoomMark /> Room</a>
        <input className="rp-name" value={plan.name} onFocus={checkpoint} onChange={(e) => setPlan({ ...plan, name: e.target.value })} aria-label="Plan name" />
        <div className="rp-sep" />
        <div className="rp-tools" role="toolbar" aria-label="Tools">
          {TOOLS.map((t) => (
            <button key={t.id} className={tool === t.id ? 'on' : ''} onClick={() => setTool(t.id)} title={`${t.label} (${t.key})`}>
              <svg viewBox="0 0 16 16" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round">{t.icon}</svg>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
        <div className="rp-sep" />
        <div className="rp-seg" role="group" aria-label="View">
          {(['2d', 'split', '3d'] as Mode[]).map((m, i) => <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)} title={`${i + 1}`}>{m === 'split' ? 'Split' : m.toUpperCase()}</button>)}
        </div>
        <div className="rp-right">
          <button className="rp-ib" onClick={undo} disabled={!past.length} title="Undo (Ctrl Z)"><svg viewBox="0 0 16 16" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={1.5}><path d="M5 4L2 7l3 3" /><path d="M2 7h7a4 4 0 010 8H7" /></svg></button>
          <button className="rp-ib" onClick={redo} disabled={!future.length} title="Redo (Ctrl Shift Z)"><svg viewBox="0 0 16 16" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={1.5}><path d="M11 4l3 3-3 3" /><path d="M14 7H7a4 4 0 000 8h2" /></svg></button>
          <label className="rp-tog" title="Snap step for drawing and moving">Snap <select value={snap} onChange={(e) => setSnap(Number(e.target.value))}>{[[0, 'Off'], [1, '1 cm'], [5, '5 cm'], [10, '10 cm'], [25, '25 cm']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="rp-tog"><input type="checkbox" checked={dims} onChange={(e) => setDims(e.target.checked)} /> Dimensions</label>
          <button className="rp-btn" onClick={() => setFitKey((k) => k + 1)} title="Fit plan (F)">Fit</button>
          <details className="rp-menu">
            <summary className="rp-btn">File</summary>
            <div onClick={(e) => (e.currentTarget.parentElement as HTMLDetailsElement).open = false}>
              <button onClick={() => replace(emptyPlan())}>New empty plan</button>
              <button onClick={() => replace(samplePlan())}>Load the sample flat</button>
              <hr />
              <button onClick={() => file.current?.click()}>Open plan file…</button>
              <button onClick={download}>Download plan file</button>
            </div>
          </details>
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) open(f); e.target.value = ''; }} />
        </div>
      </header>

      <aside className="rp-left">
        <div className="rp-panelhead"><h2>Furniture</h2><span className="dim">{CATALOG.length}</span></div>
        <input className="rp-search" placeholder="Search furniture" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="rp-lib">
          {groups.map(({ g, items }) => (
            <details key={g} open={!!query.trim() || g === 'Seating' || g === 'Tech'}>
              <summary className="rp-label">{g}<span>{items.length}</span></summary>
              <div className="rp-libgrid">
                {items.map((c) => (
                  <button key={c.kind} draggable onDragStart={(e) => { e.dataTransfer.setData('text/x-room-kind', c.kind); e.dataTransfer.effectAllowed = 'copy'; }}
                    onClick={() => addAtCentre(c.kind)} title={`${c.name}: ${c.w} × ${c.d} × ${c.h} cm${c.tags ? ` (${c.tags})` : ''}. Drag onto the plan.`}>
                    <Thumb kind={c.kind} />
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>
            </details>
          ))}
          {!groups.length && <p className="rp-note">Nothing called that yet.</p>}
        </div>
      </aside>

      <main className={`rp-stage mode-${mode}`}>
        {mode !== '3d' && (
          <div className="rp-pane">
            <Plan2D plan={plan} set={setPlan} checkpoint={checkpoint} sel={sel} setSel={setSel} tool={tool} setTool={setTool} snap={snap} fitKey={fitKey + (mode === 'split' ? 0.5 : 0)} showDims={dims} onCursor={setCursor} />
            {!plan.walls.length && !plan.items.length && tool !== 'room' && tool !== 'wall' && (
              <div className="rp-empty">
                <p>Start with a room, then add doors, windows and furniture.</p>
                <button className="rp-btn rp-primary" onClick={() => setTool('room')}>Draw a room</button>
              </div>
            )}
          </div>
        )}
        {mode !== '2d' && <div className="rp-pane rp-pane3d"><View3D plan={plan} sel={sel} cut={cut} fitKey={fitKey} /><span className="rp-panetag">3D · drag to orbit, right-drag to pan</span>
          <div className="rp-3dbar"><div className="rp-seg" role="group" aria-label="Walls"><button className={!cut ? 'on' : ''} onClick={() => setCut(false)}>Full walls</button><button className={cut ? 'on' : ''} onClick={() => setCut(true)}>Cut walls</button></div></div></div>}
      </main>

      <aside className="rp-right-panel">
        <Inspector plan={plan} sel={sel} commit={commit} setPlan={setPlan} checkpoint={checkpoint} remove={remove} duplicate={duplicate} stats={stats} setSel={setSel} />
      </aside>

      <footer className="rp-status">
        <span className="tech">{cursor ? `x ${fmtM(cursor.x)}   y ${fmtM(cursor.y)}` : ' '}</span>
        <span>{plan.rooms.length} rooms · {plan.walls.length} walls · {plan.openings.length} openings · {plan.items.length} items</span>
        <span className="rp-grow" />
        <span className="dim">{saved === 'saved' ? 'Saved in this browser' : ''}</span>
      </footer>
    </div>
  );
}

function Thumb({ kind }: { kind: string }) {
  const c = entry(kind)!;
  const pad = 6, k = Math.min((44 - pad * 2) / c.w, (34 - pad * 2) / c.d);
  return (
    <svg viewBox="-22 -17 44 34" width={44} height={34} className="rp-thumb">
      <g transform={`scale(${k})`}><Symbol it={{ ...makeItem(kind, 0, 0), color: c.color }} /></g>
    </svg>
  );
}

function RoomMark() {
  return <svg viewBox="0 0 16 16" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.6}><path d="M2 2h12v12H2z" /><path d="M2 9h5v5" /><circle cx={11.5} cy={4.5} r={1.4} fill="#ff6a2b" stroke="none" /></svg>;
}

// ---------- inspector ----------

function Num({ label, value, onCommit, unit = 'cm', min, step = 1, disabled }: { label: string; value: number; onCommit: (v: number) => void; unit?: string; min?: number; step?: number; disabled?: boolean }) {
  const [text, setText] = useState(String(Math.round(value * 10) / 10));
  const [focus, setFocus] = useState(false);
  useEffect(() => { if (!focus) setText(String(Math.round(value * 10) / 10)); }, [value, focus]);
  const done = () => { const v = parseFloat(text.replace(',', '.')); if (isFinite(v) && v !== value) onCommit(min != null ? Math.max(min, v) : v); setFocus(false); };
  // Arrow keys step the value (Shift ×10), like a pro app's number fields.
  const key = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const v = (parseFloat(text.replace(',', '.')) || 0) + (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1);
      const c = min != null ? Math.max(min, v) : v;
      setText(String(Math.round(c * 10) / 10)); onCommit(c);
    }
  };
  return (
    <label className="rp-num">
      <span>{label}</span>
      <div><input inputMode="decimal" value={text} disabled={disabled} onFocus={() => setFocus(true)} onChange={(e) => setText(e.target.value)} onBlur={done} onKeyDown={key} /><i>{unit}</i></div>
    </label>
  );
}

function Inspector({ plan, sel, commit, setPlan, checkpoint, remove, duplicate, stats, setSel }: {
  plan: Plan; sel: Sel; commit: (p: Plan) => void; setPlan: (p: Plan) => void; checkpoint: () => void;
  remove: (s: Sel) => void; duplicate: () => void; stats: { area: number; wallLen: number }; setSel: (s: Sel) => void;
}) {
  if (sel?.type === 'item') {
    const it = plan.items.find((i) => i.id === sel.id); if (!it) return null;
    const set = (patch: Partial<Item>) => commit({ ...plan, items: plan.items.map((i) => (i.id === it.id ? { ...i, ...patch } : i)) });
    return (
      <div className="rp-insp">
        <div className="rp-panelhead"><h2>{entry(it.kind)?.name ?? 'Item'}</h2><span className="dim">Furniture</span></div>
        <label className="rp-field"><span>Name</span><input value={it.name} onFocus={checkpoint} onChange={(e) => setPlan({ ...plan, items: plan.items.map((i) => (i.id === it.id ? { ...i, name: e.target.value } : i)) })} /></label>
        <div className="rp-label">Size</div>
        <div className="rp-grid3"><Num label="Width" value={it.w} min={1} onCommit={(w) => set({ w })} /><Num label="Depth" value={it.d} min={1} onCommit={(d) => set({ d })} /><Num label="Height" value={it.h} min={1} onCommit={(h) => set({ h })} /></div>
        <div className="rp-label">Position</div>
        <div className="rp-grid3"><Num label="X" value={it.x} disabled={it.locked} onCommit={(x) => set({ x })} /><Num label="Y" value={it.y} disabled={it.locked} onCommit={(y) => set({ y })} /><Num label="Above floor" value={it.z ?? 0} min={0} onCommit={(z) => set({ z })} /></div>
        <div className="rp-label">Rotation</div>
        <div className="rp-rotrow">
          <Num label="" unit="°" value={it.rot} disabled={it.locked} onCommit={(r) => set({ rot: ((r % 360) + 360) % 360 })} />
          {[-90, -15, -1, 1, 15, 90].map((dr) => <button key={dr} className="rp-btn rp-btn-xs" disabled={it.locked} onClick={() => set({ rot: (((it.rot + dr) % 360) + 360) % 360 })}>{dr > 0 ? '+' : '−'}{Math.abs(dr)}°</button>)}
        </div>
        <label className="rp-check"><input type="checkbox" checked={!!it.locked} onChange={(e) => set({ locked: e.target.checked })} /> Lock position</label>
        <div className="rp-label">Finish</div>
        <div className="rp-swatches">
          {SWATCHES.map((c) => <button key={c} style={{ background: c }} className={it.color === c ? 'on' : ''} onClick={() => set({ color: c })} aria-label={c} />)}
          <label className="rp-swatch-custom" title="Any colour"><input type="color" value={it.color} onChange={(e) => set({ color: e.target.value })} />+</label>
        </div>
        <div className="rp-row rp-actions">
          <button className="rp-btn" onClick={duplicate}>Duplicate</button>
          <button className="rp-btn rp-danger" onClick={() => remove(sel)}>Delete</button>
        </div>
        <Keys rows={[['Drag', 'move, lines up with walls'], ['Alt drag', 'move freely'], ['Q / E', 'rotate 15°'], ['Shift Q / E', 'rotate 90°'], ['Arrows', 'nudge 1 cm'], ['Shift arrows', 'nudge 10 cm'], ['↑ ↓ in a field', 'step the value'], ['Ctrl D', 'duplicate']]} />
      </div>
    );
  }
  if (sel?.type === 'wall') {
    const w = plan.walls.find((x) => x.id === sel.id); if (!w) return null;
    const ops = plan.openings.filter((o) => o.wall === w.id);
    const setWall = (patch: Partial<typeof w>) => commit({ ...plan, walls: plan.walls.map((x) => (x.id === w.id ? { ...x, ...patch } : x)) });
    const setLen = (L: number) => commit(moveVertex(plan, w.b, add(w.a, mul(dir(w), Math.max(20, L)))));
    const angle = ((Math.atan2(-(w.b.y - w.a.y), w.b.x - w.a.x) * 180) / Math.PI + 360) % 360;
    const setAngle = (deg: number) => { const r = (-deg * Math.PI) / 180, L = wallLen(w); commit(moveVertex(plan, w.b, { x: Math.round((w.a.x + Math.cos(r) * L) * 10) / 10, y: Math.round((w.a.y + Math.sin(r) * L) * 10) / 10 })); };
    return (
      <div className="rp-insp">
        <div className="rp-panelhead"><h2>Wall</h2><span className="dim">{fmtM(wallLen(w))}</span></div>
        <div className="rp-grid3"><Num label="Length" value={wallLen(w)} min={20} onCommit={setLen} /><Num label="Thickness" value={w.t} min={4} onCommit={(t) => setWall({ t })} /><Num label="Height" value={w.h} min={50} onCommit={(h) => setWall({ h })} /></div>
        <div className="rp-grid3"><Num label="Angle" unit="°" value={angle} onCommit={setAngle} /><Num label="Start X" value={w.a.x} onCommit={(x) => commit(moveVertex(plan, w.a, { ...w.a, x }))} /><Num label="Start Y" value={w.a.y} onCommit={(y) => commit(moveVertex(plan, w.a, { ...w.a, y }))} /></div>
        <p className="rp-note">Length and angle move the wall’s end point and anything joined to it. 0° points right, 90° up.</p>
        <div className="rp-label">Openings in this wall</div>
        {ops.length ? <ul className="rp-list">{ops.map((o) => <li key={o.id}><button onClick={() => setSel({ type: 'opening', id: o.id })}>{o.kind === 'door' ? 'Door' : 'Window'} <span className="tech dim">{o.w} cm</span></button></li>)}</ul> : <p className="rp-note">None. Use Door (D) or Window (N) and click this wall.</p>}
        <div className="rp-row rp-actions"><button className="rp-btn rp-danger" onClick={() => remove(sel)}>Delete wall</button></div>
        <Keys rows={[['Drag wall', 'move it'], ['Drag end dot', 'move the corner'], ['Shift', 'turn off snapping']]} />
      </div>
    );
  }
  if (sel?.type === 'opening') {
    const o = plan.openings.find((x) => x.id === sel.id); if (!o) return null;
    const w = plan.walls.find((x) => x.id === o.wall);
    const set = (patch: Partial<typeof o>) => commit({ ...plan, openings: plan.openings.map((x) => (x.id === o.id ? { ...x, ...patch } : x)) });
    return (
      <div className="rp-insp">
        <div className="rp-panelhead"><h2>{o.kind === 'door' ? 'Door' : 'Window'}</h2><span className="dim">in a {w ? fmtM(wallLen(w)) : ''} wall</span></div>
        <div className="rp-grid3">
          <Num label="Width" value={o.w} min={30} onCommit={(v) => set({ w: v, at: w ? clampAt(w, v, o.at) : o.at })} />
          <Num label="Height" value={o.h} min={30} onCommit={(h) => set({ h })} />
          {o.kind === 'window' ? <Num label="Sill" value={o.sill} min={0} onCommit={(sill) => set({ sill })} /> : <span />}
        </div>
        {w && <div className="rp-grid3">
          <Num label="Gap to start" value={o.at - o.w / 2} onCommit={(g) => set({ at: clampAt(w, o.w, g + o.w / 2) })} />
          <Num label="Gap to end" value={wallLen(w) - o.at - o.w / 2} onCommit={(g) => set({ at: clampAt(w, o.w, wallLen(w) - g - o.w / 2) })} />
          <span />
        </div>}
        <div className="rp-row"><button className="rp-btn" onClick={() => w && set({ at: wallLen(w) / 2 })}>Centre in wall</button></div>
        {o.kind === 'door' && (
          <div className="rp-row">
            <button className="rp-btn" onClick={() => set({ flip: !o.flip })}>Swing other side</button>
            <button className="rp-btn" onClick={() => set({ hinge: !o.hinge })}>Hinge other end</button>
          </div>
        )}
        <div className="rp-row rp-actions"><button className="rp-btn rp-danger" onClick={() => remove(sel)}>Delete {o.kind}</button></div>
        <Keys rows={[['Drag', 'slide along the wall']]} />
      </div>
    );
  }
  if (sel?.type === 'room') {
    const r = plan.rooms.find((x) => x.id === sel.id); if (!r) return null;
    return (
      <div className="rp-insp">
        <div className="rp-panelhead"><h2>Room</h2><span className="dim">{fmtArea(polyArea(r.pts))}</span></div>
        <label className="rp-field"><span>Name</span><input value={r.name} onFocus={checkpoint} onChange={(e) => setPlan({ ...plan, rooms: plan.rooms.map((x) => (x.id === r.id ? { ...x, name: e.target.value } : x)) })} /></label>
        <p className="rp-note">Floor area {fmtArea(polyArea(r.pts))}. Drag a wall to resize the room; the floor follows.</p>
        <div className="rp-row rp-actions"><button className="rp-btn rp-danger" onClick={() => remove(sel)}>Remove floor</button></div>
      </div>
    );
  }
  return (
    <div className="rp-insp">
      <div className="rp-panelhead"><h2>Plan</h2><span className="dim">{fmtArea(stats.area)}</span></div>
      <dl className="rp-stats">
        <div><dt>Floor area</dt><dd>{fmtArea(stats.area)}</dd></div>
        <div><dt>Wall length</dt><dd>{fmtM(stats.wallLen)}</dd></div>
        <div><dt>Rooms</dt><dd>{plan.rooms.length}</dd></div>
        <div><dt>Furniture</dt><dd>{plan.items.length}</dd></div>
      </dl>
      {plan.rooms.length > 0 && <>
        <div className="rp-label">Rooms</div>
        <ul className="rp-list">{plan.rooms.map((r) => <li key={r.id}><button onClick={() => setSel({ type: 'room', id: r.id })}>{r.name}<span className="tech dim">{fmtArea(polyArea(r.pts))}</span></button></li>)}</ul>
      </>}
      <Keys rows={[['V', 'select'], ['R', 'draw a room'], ['W', 'draw walls'], ['D / N', 'door / window'], ['M', 'measure'], ['Drag empty', 'pan'], ['Scroll', 'zoom'], ['F', 'fit plan'], ['1 2 3', '2D, split, 3D'], ['Ctrl Z', 'undo']]} />
    </div>
  );
}

function Keys({ rows }: { rows: [string, string][] }) {
  return (
    <div className="rp-keys">
      <div className="rp-label">Keys</div>
      {rows.map(([k, v]) => <div key={k}><kbd>{k}</kbd><span>{v}</span></div>)}
    </div>
  );
}
