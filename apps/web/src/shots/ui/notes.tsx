'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { addNote, deleteNote, updateNote } from '@/shots/actions';
import type { Note } from '@/shots/types';
import { useTray } from './tray';

type Region = { x: number; y: number; w: number | null; h: number | null };
type Ctx = {
  notes: Note[];
  show: boolean; setShow: (v: boolean) => void;
  marking: boolean; setMarking: (v: boolean) => void;
  draft: Region | null; setDraft: (r: Region | null) => void;
  active: string | null; setActive: (id: string | null) => void;
  focusForm: () => void; formRef: React.RefObject<HTMLTextAreaElement | null>;
};
const NotesCtx = createContext<Ctx | null>(null);
const useNotes = () => { const c = useContext(NotesCtx); if (!c) throw new Error('NotesProvider missing'); return c; };

/** Shares note state between the picture (marks) and the inspector (the list and form). */
export function NotesProvider({ notes, children }: { notes: Note[]; children: React.ReactNode }) {
  const [show, setShow] = useState(true);
  const [marking, setMarking] = useState(false);
  const [draft, setDraft] = useState<Region | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const formRef = useRef<HTMLTextAreaElement | null>(null);
  const focusForm = useCallback(() => { formRef.current?.focus(); formRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, []);
  const value = useMemo(() => ({ notes, show, setShow, marking, setMarking, draft, setDraft, active, setActive, focusForm, formRef }), [notes, show, marking, draft, active, focusForm]);
  return <NotesCtx.Provider value={value}>{children}</NotesCtx.Provider>;
}

const marked = (n: Note) => n.x != null && n.y != null;

/** The still, with numbered marks over it. In marking mode, drag for a box or click for a spot. */
export function MarkedImage({ src, alt, width, height }: { src: string; alt: string; width: number | null; height: number | null }) {
  const { notes, show, marking, setMarking, draft, setDraft, active, setActive, focusForm } = useNotes();
  const box = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [live, setLive] = useState<Region | null>(null);
  const numbered = notes.filter(marked);

  const at = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  const down = (e: React.PointerEvent) => {
    if (!marking) return;
    e.preventDefault();
    (e.target as Element).setPointerCapture(e.pointerId);
    start.current = at(e);
    setLive({ ...start.current, w: 0, h: 0 });
  };
  const move = (e: React.PointerEvent) => {
    if (!start.current) return;
    const p = at(e), s = start.current;
    setLive({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) });
  };
  const up = () => {
    if (!start.current || !live) return;
    const r = (live.w ?? 0) > 0.01 && (live.h ?? 0) > 0.01 ? live : { x: start.current.x, y: start.current.y, w: null, h: null };
    start.current = null; setLive(null);
    setDraft(r); setMarking(false); focusForm();
  };

  const shown = live ?? draft;
  return (
    <div className="marked" ref={box} data-marking={marking || undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up}
      style={width && height ? { aspectRatio: `${width} / ${height}` } : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} draggable={false} />
      {show ? numbered.map((n, i) => (
        <button key={n.id} type="button" className={`mark ${n.w != null ? 'box' : 'pin'} ${active === n.id ? 'on' : ''} ${n.shared ? '' : 'private'}`}
          style={{ left: `${n.x! * 100}%`, top: `${n.y! * 100}%`, ...(n.w != null ? { width: `${n.w * 100}%`, height: `${n.h! * 100}%` } : {}) }}
          onMouseEnter={() => setActive(n.id)} onMouseLeave={() => setActive(null)}
          onClick={(e) => { e.stopPropagation(); setActive(n.id); document.getElementById(`note-${n.id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }}
          aria-label={`Note ${i + 1}: ${n.body.slice(0, 60)}`}>
          <span>{i + 1}</span>
        </button>
      )) : null}
      {shown ? <i className={`mark draft ${shown.w != null && shown.w > 0 ? 'box' : 'pin'}`} style={{ left: `${shown.x * 100}%`, top: `${shown.y * 100}%`, ...(shown.w ? { width: `${shown.w * 100}%`, height: `${shown.h! * 100}%` } : {}) }} /> : null}
      {marking ? <div className="mark-hint">Drag a box, or click a spot. Esc to cancel.</div> : null}
    </div>
  );
}

/** The notes list and the add form, in the inspector. */
export function NotesPanel({ shotId, signedIn }: { shotId: string; signedIn: boolean }) {
  const { notes, show, setShow, marking, setMarking, draft, setDraft, active, setActive, formRef } = useNotes();
  const [body, setBody] = useState('');
  const [shared, setShared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const router = useRouter();
  const numbered = notes.filter(marked);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (marking || draft)) { setMarking(false); setDraft(null); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [marking, draft, setMarking, setDraft]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true); setMsg('');
    const r = await addNote(shotId, { body, shared, ...(draft ?? {}) });
    setBusy(false);
    if (!r.ok) { setMsg(r.message ?? 'Could not save.'); return; }
    setBody(''); setDraft(null);
    router.refresh();
  };

  return (
    <div className="sec notes">
      <div className="row between">
        <span className="label">Notes{notes.length ? ` · ${notes.length}` : ''}</span>
        {numbered.length ? <label className="check small"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Show marks (M)</label> : null}
      </div>
      {notes.length ? (
        <ol className="note-list">
          {notes.map((n) => {
            const idx = numbered.indexOf(n);
            return (
              <li key={n.id} id={`note-${n.id}`} className={active === n.id ? 'on' : ''} onMouseEnter={() => setActive(n.id)} onMouseLeave={() => setActive(null)}>
                <div className="note-head">
                  {idx >= 0 ? <span className="note-n">{idx + 1}</span> : null}
                  <b>{n.author}</b>
                  <span className="dim">{new Date(n.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                  <span className={`note-vis ${n.shared ? '' : 'private'}`}>{n.shared ? 'Shared' : 'Only you'}</span>
                </div>
                {editing === n.id ? (
                  <EditNote note={n} done={() => { setEditing(null); router.refresh(); }} />
                ) : (
                  <p className="prose">{n.body}</p>
                )}
                {n.mine && editing !== n.id ? (
                  <div className="note-actions">
                    <button type="button" className="linkish" onClick={() => setEditing(n.id)}>Edit</button>
                    <button type="button" className="linkish" onClick={async () => { const r = await deleteNote(n.id); if (r.ok) router.refresh(); else setMsg(r.message ?? ''); }}>Delete</button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : <p className="dim small">No notes yet. Notes are private unless you share them, and can point at a spot on the frame.</p>}

      {signedIn ? (
        <form className="note-form" onSubmit={save}>
          <textarea ref={formRef} value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={2000}
            placeholder={draft ? 'What about this spot?' : 'A note on this frame: lighting, lens, why it works…'}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void save(e); }} aria-label="New note" />
          <div className="row between">
            <div className="row">
              <button type="button" className={`btn btn-sm ${marking ? 'btn-primary' : ''}`} onClick={() => { setMarking(!marking); if (marking) setDraft(null); }}>
                {draft ? (draft.w != null ? 'Box marked' : 'Spot marked') : marking ? 'Marking…' : 'Mark on frame'}
              </button>
              {draft ? <button type="button" className="btn-x" onClick={() => setDraft(null)} aria-label="Remove mark">×</button> : null}
            </div>
            <label className="check small"><input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />Share</label>
          </div>
          {shared ? <p className="dim small">Shared notes are seen by everyone who can see this still. Keep to the guidelines.</p> : null}
          {msg ? <p className="small" style={{ color: 'var(--bad)' }}>{msg}</p> : null}
          <button className="btn btn-sm btn-primary" disabled={busy || !body.trim()}>{busy ? 'Saving…' : 'Add note'}</button>
        </form>
      ) : null}
    </div>
  );
}

function EditNote({ note, done }: { note: Note; done: () => void }) {
  const [body, setBody] = useState(note.body);
  const [shared, setShared] = useState(note.shared);
  const [msg, setMsg] = useState('');
  return (
    <form className="note-form" onSubmit={async (e) => {
      e.preventDefault();
      const r = await updateNote(note.id, { body, shared, x: note.x, y: note.y, w: note.w, h: note.h });
      if (r.ok) done(); else setMsg(r.message ?? 'Could not save.');
    }}>
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={2000} aria-label="Edit note" autoFocus />
      <div className="row between">
        <label className="check small"><input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />Share</label>
        <div className="row"><button type="button" className="btn btn-sm btn-ghost" onClick={done}>Cancel</button><button className="btn btn-sm">Save</button></div>
      </div>
      {msg ? <p className="small" style={{ color: 'var(--bad)' }}>{msg}</p> : null}
    </form>
  );
}

/**
 * Keys in the viewer: ← → previous/next still in the film, Esc back to where
 * you came from, P pick, N new note, M marks on/off.
 */
export function ViewerKeys({ prev, next, back, shotId }: { prev: string | null; next: string | null; back: string; shotId: string }) {
  const router = useRouter();
  const tray = useTray();
  const onPick = () => tray.toggle(shotId);
  const c = useContext(NotesCtx);
  useEffect(() => {
    if (prev) router.prefetch(prev);
    if (next) router.prefetch(next);
  }, [prev, next, router]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement)?.closest('input, textarea, select, [contenteditable]')) return;
      if (e.key === 'ArrowLeft' && prev) router.push(prev, { scroll: false });
      else if (e.key === 'ArrowRight' && next) router.push(next, { scroll: false });
      else if (e.key === 'Escape' && !c?.marking && !c?.draft) router.push(back);
      else if (e.key === 'p' || e.key === 'P') onPick();
      else if ((e.key === 'n' || e.key === 'N') && c) { e.preventDefault(); c.focusForm(); }
      else if ((e.key === 'm' || e.key === 'M') && c) c.setShow(!c.show);
      else return;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prev, next, back, router, onPick, c]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
