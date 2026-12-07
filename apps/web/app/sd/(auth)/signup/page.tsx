import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@northem/core/supabase/server';
import { hasSupabase } from '@northem/core/env';
import { SignupForm } from '@/shots/login-form';

export const metadata: Metadata = { title: 'Create a Northem account' };

export default async function Signup() {
  if (hasSupabase && (await (await supabaseServer()).auth.getUser()).data.user) redirect('/');
  return (
    <div className="auth-card">
      <h1>Create a Northem account</h1>
      <p className="muted">One account for Stillroom and the other Northem tools: the portal, Screenplay Studio, Graphite and Cinderra.</p>
      <SignupForm />
      <p className="dim small">Already have one? <Link href="/login">Sign in</Link></p>
    </div>
  );
}
