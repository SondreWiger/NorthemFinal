'use client';
import { useActionState, useState } from 'react';
import { createCompany, type StartState } from '@/suite-actions';

export function StartForm() {
  const [state, run, pending] = useActionState<StartState | null, FormData>(createCompany, null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const auto = name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 41);
  return (
    <form action={run} className="stack">
      <div className="field"><label htmlFor="name">Company name</label>
        <input id="name" name="name" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Fjord Films" autoComplete="organization" />
      </div>
      <div className="field"><label htmlFor="slug">Short address</label>
        <input id="slug" name="slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} placeholder={auto || 'fjord-films'} pattern="[a-z0-9][a-z0-9-]{1,40}" />
        <small className="muted">Used in links and in each app&apos;s workspace. Letters, digits and dashes.</small>
      </div>
      {state?.message ? <div className="notice notice-bad" role="status">{state.message}</div> : null}
      <button className="btn btn-primary" disabled={pending}>{pending ? 'Setting up…' : 'Create the company'}</button>
    </form>
  );
}
