'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

const KEY = 'sd-first-run-v1';

/** A short "where to start" card for new accounts. Closes for good once dismissed. */
export function FirstRun({ name }: { name: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => { try { setShow(!localStorage.getItem(KEY)); } catch { /* private mode */ } }, []);
  if (!show) return null;
  const close = () => { try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ } setShow(false); };
  return (
    <section className="firstrun" aria-label="Getting started">
      <div className="row between">
        <b>Welcome to Stillroom, {name.split(' ')[0]}.</b>
        <button type="button" className="btn-x" onClick={close} aria-label="Close">×</button>
      </div>
      <ol>
        <li><span>Search</span> Type a DP, lens or place above, or tick filters on the left. Press / to jump to the search.</li>
        <li><span>Collect</span> Tick stills to select them, then add them to a collection, download them or send them to Cinderra.</li>
        <li><span>Take notes</span> Open a still and mark the key light or the practical. Notes are private unless you share them.</li>
        <li><span>Add</span> <Link href="/add">Add a film</Link>, then drop stills or grab frames straight from a video.</li>
      </ol>
      <div className="row"><button type="button" className="btn btn-sm" onClick={close}>Got it</button><Link href="/guidelines" className="btn btn-sm btn-ghost">Read the guidelines</Link></div>
    </section>
  );
}
