'use client';
import { useActionState, useRef, useState } from 'react';
import { supabaseBrowser } from '@northem/core/supabase/browser';
import { changeEmail, changePassword, deleteAccount, deleteStillroomData, saveAvatar, saveMailPrefs, saveName, signOutOthers, type AccountState } from '../account-actions';

function Notice({ s }: { s: AccountState | null }) {
  return s?.message ? <div className={`notice ${s.ok ? 'notice-ok' : 'notice-bad'}`} role="status">{s.message}</div> : null;
}

export function NameForm({ name, headline }: { name: string; headline?: string | null }) {
  const [s, run, pending] = useActionState<AccountState | null, FormData>(saveName, null);
  return (
    <form action={run} className="stack">
      <div className="fields">
        <label>Name<input name="name" defaultValue={name} maxLength={80} required autoComplete="name" /></label>
        <label>What you do<input name="headline" defaultValue={headline ?? ''} maxLength={120} placeholder="Cinematographer, Oslo" /></label>
      </div>
      <Notice s={s} />
      <div className="form-actions"><button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button></div>
    </form>
  );
}

export function PasswordForm({ reset }: { reset: boolean }) {
  const [s, run, pending] = useActionState<AccountState | null, FormData>(changePassword, null);
  return (
    <form action={run} className="stack">
      {reset ? <div className="notice notice-ok">You’re signed in from the reset link. Choose a new password.</div> : null}
      <div className="fields">
        <label>New password<input name="password" type="password" autoComplete="new-password" minLength={8} required autoFocus={reset} /></label>
        <label>Repeat it<input name="confirm" type="password" autoComplete="new-password" minLength={8} required /></label>
      </div>
      <Notice s={s} />
      <div className="form-actions"><button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Change password'}</button></div>
    </form>
  );
}

export function DeleteDataForm() {
  const [s, run, pending] = useActionState<AccountState | null, FormData>(deleteStillroomData, null);
  return (
    <form action={run} className="stack">
      <label>Type DELETE to confirm<input name="confirm" autoComplete="off" required /></label>
      <Notice s={s} />
      <div className="form-actions"><button className="btn btn-danger" disabled={pending}>{pending ? 'Deleting…' : 'Delete my Stillroom content'}</button></div>
    </form>
  );
}

export function EmailForm({ email, confirmed }: { email: string | null; confirmed: boolean }) {
  const [s, run, pending] = useActionState<AccountState | null, FormData>(changeEmail, null);
  return (
    <form action={run} className="stack">
      {confirmed ? <div className="notice notice-ok">Your email address is confirmed.</div> : null}
      <label>Email address<input name="email" type="email" defaultValue={email ?? ''} autoComplete="email" required /></label>
      <Notice s={s} />
      <div className="form-actions"><button className="btn" disabled={pending}>{pending ? 'Sending…' : 'Change email'}</button></div>
    </form>
  );
}

export function SessionsForm() {
  const [s, run, pending] = useActionState<AccountState | null, FormData>(signOutOthers, null);
  return (
    <form action={run} className="stack">
      <Notice s={s} />
      <div className="form-actions" style={{ justifyContent: 'flex-start' }}><button className="btn" disabled={pending}>{pending ? 'Signing out…' : 'Sign out on all other devices'}</button></div>
    </form>
  );
}

export function MailPrefsForm({ reviewMail }: { reviewMail: boolean }) {
  const [s, run, pending] = useActionState<AccountState | null, FormData>(saveMailPrefs, null);
  return (
    <form action={run} className="stack">
      <label className="check"><input type="checkbox" name="review_mail" defaultChecked={reviewMail} />Email me when a pack I sent is approved or rejected</label>
      <Notice s={s} />
      <div className="form-actions" style={{ justifyContent: 'flex-start' }}><button className="btn" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button></div>
    </form>
  );
}

export function DeleteAccountForm({ email }: { email: string | null }) {
  const [s, run, pending] = useActionState<AccountState | null, FormData>(deleteAccount, null);
  return (
    <form action={run} className="stack">
      <label>Type your email address{email ? ` (${email})` : ""} to confirm<input name="email" autoComplete="off" required /></label>
      <Notice s={s} />
      <div className="form-actions"><button className="btn btn-danger" disabled={pending}>{pending ? 'Deleting…' : 'Delete my Northem account'}</button></div>
    </form>
  );
}

/** Uploads a square-cropped 400 px JPEG to avatars/<me>/ and saves its address on the profile. */
export function AvatarForm({ userId, avatar, initials, demo }: { userId: string; avatar: string | null; initials: string; demo: boolean }) {
  const [src, setSrc] = useState(avatar);
  const [msg, setMsg] = useState<AccountState | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (demo) { setMsg({ message: 'This is the demo library. Connect Supabase to change your picture.' }); return; }
    setBusy(true); setMsg(null);
    try {
      const bmp = await createImageBitmap(file);
      const side = Math.min(bmp.width, bmp.height);
      const c = document.createElement('canvas');
      c.width = c.height = 400;
      c.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 400, 400);
      bmp.close();
      const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', 0.88));
      const db = supabaseBrowser();
      const path = `${userId}/stillroom-${Date.now()}.jpg`;
      const { error } = await db.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
      if (error) throw new Error(error.message);
      const url = db.storage.from('avatars').getPublicUrl(path).data.publicUrl;
      const r = await saveAvatar(url);
      setMsg(r);
      if (r.ok) setSrc(url);
    } catch (e) {
      setMsg({ message: e instanceof Error ? e.message : 'Could not read that picture.' });
    }
    setBusy(false);
  };
  return (
    <div className="row" style={{ gap: 14 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" className="avatar-lg" /> : <span className="avatar-lg">{initials}</span>}
      <div className="stack" style={{ gap: 6 }}>
        <div className="row">
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : src ? 'Change picture' : 'Add a picture'}</button>
          {src ? <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={async () => { const r = await saveAvatar(null); setMsg(r); if (r.ok) setSrc(null); }}>Remove</button> : null}
        </div>
        <span className="dim small">Shown with your shared notes and on the Northem portal.</span>
        <Notice s={msg} />
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}
