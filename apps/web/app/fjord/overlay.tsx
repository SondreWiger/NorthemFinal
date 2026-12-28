'use client';
import { useEffect, useRef, useState } from 'react';
import { startGame, type Game } from './game';
import { Sound } from './sound';

// Fjord's overlay on top of a small game: notes, a chat and the volumes. What
// has Keep on stays when the overlay closes, and lets every click through.
interface Todo { text: string; done: boolean }
type Name = 'notes' | 'chat';
interface Pane { x: number; y: number; open: boolean; keep: boolean; faint: number; bare: boolean }
const FAINT = [1, .85, .65, .45];

function Keep({ on, flip, label }: { on: boolean; flip: () => void; label: string }) {
  return <button type="button" className="fj-check" role="switch" aria-checked={on} onClick={flip}><i aria-hidden />{label}</button>;
}

export function Overlay() {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<Game | null>(null);
  const sound = useRef<Sound | null>(null);
  const [open, setOpen] = useState(true);
  const [fish, setFish] = useState(0);
  const [todo, setTodo] = useState<Todo[]>([{ text: 'Find the fish', done: true }, { text: 'Stay off the ice', done: false }, { text: 'Answer Nora', done: false }]);
  const [panes, setPanes] = useState<Record<Name, Pane>>({ notes: { x: 24, y: 24, open: true, keep: true, faint: 0, bare: true }, chat: { x: 330, y: 60, open: false, keep: false, faint: 0, bare: false } });
  const [says, setSays] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [toast, setToast] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [level, setLevel] = useState({ mac: .8, tape: .7, game: .5 });

  useEffect(() => {
    if (innerWidth < 700) setPanes((l) => ({ notes: { ...l.notes, x: 12, y: 12 }, chat: { ...l.chat, x: 30, y: 190 } }));
    const g = startGame(canvas.current!, setFish);
    game.current = g;
    let t = 0;
    const see = new IntersectionObserver(([e]) => {
      g.seen(e!.isIntersecting);
      if (e!.isIntersecting && !t) t = window.setTimeout(() => setToast(true), 2200);
      if (!e!.isIntersecting) { sound.current?.stop(); setPlaying(false); }
    }, { threshold: .15 });
    see.observe(stage.current!);
    return () => { see.disconnect(); clearTimeout(t); g.end(); sound.current?.end(); };
  }, []);
  useEffect(() => { game.current?.play(!open); }, [open]);
  // Out in the game a message leaves by itself.
  useEffect(() => { if (open || !toast) return; const t = setTimeout(() => setToast(false), 7000); return () => clearTimeout(t); }, [open, toast]);
  useEffect(() => { sound.current?.level(level); }, [level]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const r = stage.current!.getBoundingClientRect(), near = r.top < innerHeight * .7 && r.bottom > innerHeight * .3;
      if (!near) return;
      if (e.ctrlKey && e.metaKey && e.key.toLowerCase() === 'm') { e.preventDefault(); setOpen((o) => !o); }
      else if (e.key === 'Escape' && stage.current!.dataset.open) { setOpen(false); canvas.current?.focus({ preventScroll: true }); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  const set = (n: Name, p: Partial<Pane>) => setPanes((l) => ({ ...l, [n]: { ...l[n], ...p } }));
  const toggle = () => { setOpen(!open); if (open) canvas.current?.focus({ preventScroll: true }); };
  const play = () => {
    if (playing) sound.current?.stop();
    else { sound.current ??= new Sound(); sound.current.level(level); sound.current.start(); }
    setPlaying(!playing);
  };
  const drag = (e: React.PointerEvent, n: Name) => {
    if (e.button || (e.target as HTMLElement).closest('button')) return;
    const el = e.currentTarget as HTMLElement, box = el.parentElement!, p = panes[n], sx = e.clientX, sy = e.clientY, s = stage.current!;
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (m) => set(n, { x: Math.max(0, Math.min(p.x + m.clientX - sx, s.clientWidth - box.offsetWidth)), y: Math.max(0, Math.min(p.y + m.clientY - sy, s.clientHeight - 60)) });
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = el.onpointerup = el.onpointercancel = null; };
  };
  const answer = () => { set('chat', { open: true }); setToast(false); setOpen(true); };

  const done = todo.filter((t) => t.done).length;
  const pane = (n: Name, title: string, body: React.ReactNode) => {
    const p = panes[n];
    if (!p.open || (!open && !p.keep)) return null;
    return (
      <div className="fj-pane" data-bare={(!open && n === 'notes' && p.bare) || undefined} data-kept={!open || undefined} inert={!open}
        style={{ transform: `translate(${p.x}px, ${p.y}px)`, opacity: open ? 1 : FAINT[p.faint] }}>
        <div className="fj-pane-head" onPointerDown={(e) => drag(e, n)}>
          <b>{title}</b>
          {n === 'notes' && p.keep ? <Keep on={p.bare} flip={() => set(n, { bare: !p.bare })} label="Text only" /> : null}
          {p.keep ? <button type="button" onClick={() => set(n, { faint: (p.faint + 1) % 4 })} aria-label="How see-through it is">{FAINT[p.faint]! * 100}%</button> : null}
          <Keep on={p.keep} flip={() => set(n, { keep: !p.keep })} label="Keep" />
          <button type="button" aria-label={`Close ${title}`} onClick={() => set(n, { open: false })}>×</button>
        </div>
        {body}
      </div>
    );
  };
  const row = (k: keyof typeof level, name: string, by: string, extra?: React.ReactNode) => (
    <div className="fj-mix">
      <div><b>{name}</b><small>{by}</small></div>
      {extra}
      <input type="range" min="0" max="100" value={Math.round(level[k] * 100)} aria-label={`Volume of ${name}`} onChange={(e) => setLevel({ ...level, [k]: Number(e.target.value) / 100 })} style={{ ['--v' as string]: `${level[k] * 100}%` }} />
    </div>
  );

  return (
    <div className="fj-stagewrap">
      <div className="fj-stage" ref={stage} data-open={open || undefined}>
        <canvas ref={canvas} tabIndex={0} role="img" aria-label="A small game: row a boat between ice floes and pick up fish. Steer with the left and right arrow keys, or by dragging." />
        <span className="fj-score">{fish} fish</span>
        {pane('notes', 'Notes', (
          <div className="fj-todo">
            {todo.map((t, i) => (
              <label key={i}><input type="checkbox" checked={t.done} onChange={() => setTodo(todo.map((o, k) => (k === i ? { ...o, done: !o.done } : o)))} />
                <input type="text" aria-label="To do" value={t.text} maxLength={40} onChange={(e) => setTodo(todo.map((o, k) => (k === i ? { ...o, text: e.target.value } : o)))} /></label>
            ))}
            <div className="fj-done" role="img" aria-label={`${done} of ${todo.length} done`}><i style={{ width: `${(done / Math.max(1, todo.length)) * 100}%` }} /></div>
            {todo.length < 6 ? <button type="button" className="fj-add" onClick={() => setTodo([...todo, { text: '', done: false }])}>Add a line</button> : null}
          </div>
        ))}
        {pane('chat', 'Chat', (
          <form className="fj-chat" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { setSays([...says, draft.trim()]); setDraft(''); setTodo((l) => l.map((t) => (t.text === 'Answer Nora' ? { ...t, done: true } : t))); } }}>
            <p><b>Nora</b>Are you still fishing?</p>
            {says.slice(-3).map((s, i) => <p key={i}><b>You</b>{s}</p>)}
            <input type="text" aria-label="Answer Nora" placeholder="Answer Nora" value={draft} maxLength={60} onChange={(e) => setDraft(e.target.value)} />
          </form>
        ))}
        {toast ? (
          <button type="button" className="fj-toast" inert={!open} onClick={answer}><b>Nora</b><span>Are you still fishing?</span>{open ? <small>Click to answer</small> : null}</button>
        ) : null}
        {open ? (
          <div className="fj-mixer">
            {row('mac', 'Mac', 'Everything together')}
            {row('tape', 'Slow tape', 'Playing in a tab', <button type="button" onClick={play}>{playing ? 'Pause' : 'Play'}</button>)}
            {row('game', 'The game', 'Another app')}
            <div className="fj-mix-more">
              <button type="button" aria-pressed={panes.notes.open} onClick={() => set('notes', { open: !panes.notes.open })}>Notes</button>
              <button type="button" aria-pressed={panes.chat.open} onClick={() => (panes.chat.open ? set('chat', { open: false }) : answer())}>Chat</button>
            </div>
          </div>
        ) : null}
      </div>
      <div className="fj-switch">
        <button type="button" className="fj-hotkey" onClick={toggle}>
          <span className="fj-keys" aria-hidden><kbd>⌃</kbd><kbd>⌘</kbd><kbd>M</kbd></span>
          <span>{open ? 'Close the overlay and row' : 'Open the overlay'}</span>
        </button>
        <p className="fj-try">{open ? 'Tick things off, move the windows, turn the music down.' : 'Steer with the arrow keys or drag. Your notes stay, and clicks go to the game.'}</p>
      </div>
    </div>
  );
}
