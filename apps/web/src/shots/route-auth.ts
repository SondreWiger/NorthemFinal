import 'server-only';
import { hasSupabase } from '@northem/core/env';
import { supabaseServer } from '@northem/core/supabase/server';

/** Route handlers answer 401 instead of redirecting: they are called by fetch and <video>. */
export async function signedIn() {
  if (!hasSupabase) return true;
  const db = await supabaseServer();
  const { data } = await db.auth.getUser();
  return Boolean(data.user);
}
