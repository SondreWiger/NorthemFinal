import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@northem/core/supabase/server';
import { OWNER_EMAIL } from './content';

/**
 * Meg is for one person. Same Northem sign-in as the portal and admin, but only
 * the owner email gets in. The tables are locked to the same email by RLS
 * (me_is_owner), so this check is the friendly door, not the only lock.
 */
export const requireOwner = cache(async () => {
  const db = await supabaseServer();
  const { data } = await db.auth.getUser();
  if (!data.user) redirect('/login');
  if ((data.user.email ?? '').toLowerCase() !== OWNER_EMAIL) redirect('/no-access');
  return { db, userId: data.user.id, email: data.user.email! };
});
