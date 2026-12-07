'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

// Stillroom only sets cookies it needs (sign-in), so this informs rather than asks.
const KEY = 'sd-cookie-notice';

export function CookieNotice() {
  const [show, setShow] = useState(false);
  useEffect(() => { try { setShow(!localStorage.getItem(KEY)); } catch { /* storage blocked */ } }, []);
  if (!show) return null;
  const close = () => { try { localStorage.setItem(KEY, '1'); } catch { /* storage blocked */ } setShow(false); };
  return (
    <div className="cookie" role="region" aria-label="Cookies">
      <span>Stillroom only uses the cookies it needs to keep you signed in. No tracking. <Link href="/cookies">Cookie policy</Link></span>
      <button className="btn btn-sm" onClick={close}>OK</button>
    </div>
  );
}
