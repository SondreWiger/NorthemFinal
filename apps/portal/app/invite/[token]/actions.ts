'use server';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { syncOrgEverywhere } from '@northem/core/suite-team';
import { supabaseServer } from '@northem/core/supabase/server';

export async function acceptInvite(fd: FormData) {
  const token = String(fd.get('token') ?? '');
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('accept_invite', { p_token: token });
  if (error) redirect(`/invite/${encodeURIComponent(token)}?error=${encodeURIComponent(error.message)}`);
  const res = data as { project_id: string | null; org_id: string | null } | null;
  // A new member: add them to the company's workspace in every app straight away.
  const orgId = res?.org_id;
  if (orgId) after(() => syncOrgEverywhere(orgId).then(() => undefined));
  redirect(res?.project_id ? `/me?welcome=1&project=${res.project_id}` : '/me?welcome=1');
}
