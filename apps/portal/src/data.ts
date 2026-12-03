import 'server-only';
import { cache } from 'react';
import { supabaseServer } from '@northem/core/supabase/server';
import type { Profile, Project, ProjectRole } from '@northem/core/types';

export const myProjects = cache(async (orgId: string, userId: string) => {
  const db = await supabaseServer();
  const [{ data: mine }, { data: visible }] = await Promise.all([
    db.from('project_members').select('role, title, project:projects(*)').eq('user_id', userId),
    db.from('projects').select('*').eq('org_id', orgId).order('updated_at', { ascending: false }).limit(200),
  ]);
  const roles = new Map<string, { role: ProjectRole; title: string | null }>();
  for (const m of (mine as unknown as { role: ProjectRole; title: string | null; project: Project | null }[]) ?? []) {
    if (m.project) roles.set(m.project.id, { role: m.role, title: m.title });
  }
  const all = ((visible as Project[]) ?? []);
  return { all, mine: all.filter((p) => roles.has(p.id)), roles };
});

export async function projectRole(projectId: string): Promise<ProjectRole | null> {
  const db = await supabaseServer();
  const { data } = await db.rpc('my_project_role_rpc', { p_project: projectId });
  return (data as ProjectRole | null) ?? null;
}

export const profilesById = async (ids: string[]): Promise<Map<string, Profile>> => {
  const uniq = [...new Set(ids.filter(Boolean))];
  if (!uniq.length) return new Map();
  const db = await supabaseServer();
  const { data } = await db.from('profiles').select('*').in('id', uniq);
  return new Map(((data as Profile[]) ?? []).map((p) => [p.id, p]));
};

export const unreadCounts = cache(async () => {
  const db = await supabaseServer();
  const { count } = await db.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
  return { notifications: count ?? 0 };
});
