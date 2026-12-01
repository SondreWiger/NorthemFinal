'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Keeps a server-rendered page live: re-renders it every `seconds` while the
 * tab is visible (and at once when it comes back), so a script being written
 * in Screenplay Studio, or a team changing in an app, shows up here without a
 * reload. `at` is when the server rendered this copy.
 */
export function LiveRefresh({ seconds = 15, at }: { seconds?: number; at: string }) {
  const router = useRouter();
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') router.refresh(); };
    const id = window.setInterval(tick, Math.max(5, seconds) * 1000);
    const onVis = () => { setPaused(document.visibilityState !== 'visible'); tick(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, [router, seconds]);
  const time = new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return (
    <span className="small muted" aria-live="polite" title={`Refreshes every ${seconds} seconds while this tab is open`}>
      <span aria-hidden style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 8, marginRight: 6, background: paused ? 'var(--muted, #888)' : 'var(--accent)' }} />
      {paused ? 'Paused' : 'Live'} · {time}
    </span>
  );
}
