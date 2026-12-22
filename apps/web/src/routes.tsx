// Page bodies shared by every site. Each site folder's page files are thin
// wrappers that pass their site key, so URLs and behaviour stay identical
// while the look comes from that site's stylesheet.
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import type { SiteKey } from '@northem/core/types';
import { env } from '@northem/core/env';
import {
  getDivisions, getOpening, getPersonBundle, getProjectBundle, listOpenings, listPeople, listPodcasts, listProjects,
} from '@northem/core/queries';
import { OpeningList, PersonPage, PodcastList, ProjectGrid, ProjectPage, Avatar } from '@northem/ui/public';
import { SiteForm } from '@northem/ui/forms';
import { SITE_CONFIG } from './sites';
import { submitForm } from './actions';
import { castingFor, getCasting } from '@northem/core/casting';
import { CastingBoard } from './bits';


type Params<K extends string> = { params: Promise<Record<K, string>> };

function PageHead({ kicker, title, intro }: { kicker: string; title: string; intro?: string }) {
  return (
    <header className="page-head nm-wrap">
      <span className="nm-kicker">{kicker}</span>
      <h1>{title}</h1>
      {intro ? <p>{intro}</p> : null}
    </header>
  );
}

export async function WorkPage({ site }: { site: SiteKey }) {
  const c = SITE_CONFIG[site];
  const [projects, divisions] = await Promise.all([listProjects(c.division), getDivisions()]);
  return (
    <>
      <PageHead kicker={c.name} title={site === 'dev' ? 'Products & work' : site === 'prod' ? 'Films' : 'The work'} intro={c.description} />
      <section className="nm-wrap page-body"><ProjectGrid projects={projects} divisions={divisions} site={site} variant={c.workVariant} /></section>
    </>
  );
}

export async function ProjectRoute({ site, params }: { site: SiteKey } & Params<'slug'>) {
  const { slug } = await params;
  const [bundle, divisions, casting] = await Promise.all([getProjectBundle(slug), getDivisions(), getCasting()]);
  if (!bundle) notFound();
  const p = bundle.project;
  const now = castingFor(casting, p.title);
  const division = divisions.find((d) => d.id === p.division_id);
  const more = (await listProjects(division?.slug ?? null, 7)).filter((x) => x.id !== p.id).slice(0, 4);
  return (
    <>
      {now ? (
        <a className="proj-casting" href={now.url}>
          <b>Now casting</b><span>{now.roles.map((r) => r.title).join(' · ')}</span><i>Apply →</i>
        </a>
      ) : null}
      <ProjectPage bundle={bundle} site={site} divisions={divisions} />
      {more.length ? (
        <section className="nm-wrap x-sec" aria-labelledby="more">
          <div className="x-head"><h2 id="more" className="x-h2">More from {division?.name ?? 'Northem'}</h2><a className="x-more" href="/work">All of it</a></div>
          <ProjectGrid projects={more} divisions={divisions} site={site} variant={SITE_CONFIG[site].workVariant} />
        </section>
      ) : null}
    </>
  );
}

export async function projectMetadata({ params }: Params<'slug'>): Promise<Metadata> {
  const { slug } = await params;
  const b = await getProjectBundle(slug);
  if (!b) return { title: 'Not found' };
  const p = b.project;
  return {
    title: p.title, description: p.logline ?? undefined,
    openGraph: { title: p.title, description: p.logline ?? undefined, images: p.poster_url ? [p.poster_url] : undefined },
    robots: p.visibility === 'unlisted' ? { index: false } : undefined,
  };
}

export async function PeoplePage({ site }: { site: SiteKey }) {
  const people = await listPeople();
  const c = SITE_CONFIG[site];
  return (
    <>
      <PageHead kicker={c.name} title={site === 'prod' ? 'Faces' : 'People'} intro="Everyone who has made something with us. Click anyone to see what else they've done." />
      <section className="nm-wrap page-body">
        <ul className="people-grid">
          {people.map((p) => (
            <li key={p.id}><a href={`/people/${p.slug}`}><Avatar name={p.name} src={p.photo_url} size={96} /><strong>{p.name}</strong><small>{p.known_for}</small></a></li>
          ))}
        </ul>
      </section>
    </>
  );
}

export async function PersonRoute({ site, params }: { site: SiteKey } & Params<'slug'>) {
  const { slug } = await params;
  const [bundle, divisions] = await Promise.all([getPersonBundle(slug), getDivisions()]);
  if (!bundle) notFound();
  return <PersonPage bundle={bundle} site={site} divisions={divisions} portalUrl={env.portalUrl} />;
}

export async function personMetadata({ params }: Params<'slug'>): Promise<Metadata> {
  const { slug } = await params;
  const b = await getPersonBundle(slug);
  return b ? { title: b.person.name, description: b.person.bio ?? b.person.known_for ?? undefined } : { title: 'Not found' };
}

export async function JoinPage({ site }: { site: SiteKey }) {
  const c = SITE_CONFIG[site];
  const [openings, casting] = await Promise.all([listOpenings(c.division), site === 'prod' || site === 'landing' ? getCasting() : null]);
  return (
    <>
      <PageHead kicker={c.name} title={site === 'prod' ? 'Casting & crew' : 'Join us'} intro="Crew calls, jobs and collaborations. Nothing that fits? Send an open application below." />
      {casting ? (
        <section className="nm-wrap page-body join-casting">
          <div className="x-head">
            <h2 className="x-h2">Acting? Casting has its own home.</h2>
            <p className="x-cta" style={{ margin: 0 }}><a className="x-btn" href={casting.apply_url}>Make a casting profile</a><a className="x-more" href={casting.casting_url}>All open roles</a></p>
          </div>
          <CastingBoard feed={casting} limit={3} />
        </section>
      ) : null}
      <section className="nm-wrap page-body">{casting ? <h2 className="join-h">Crew and jobs</h2> : null}<OpeningList openings={openings} /></section>
      <section className="nm-wrap page-body form-panel">
        <h2>Open application</h2>
        <SiteForm action={submitForm} form="application" division={c.division} submitLabel="Send application" successTitle="Application sent"
          fields={[{ name: 'name', label: 'Your name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true },
            { name: 'role', label: 'What you do', placeholder: 'Gaffer, actor, developer, editor…' }, { name: 'portfolio', label: 'Portfolio or showreel', type: 'url' },
            { name: 'message', label: 'Tell us about you', type: 'textarea', required: true }]} />
      </section>
    </>
  );
}

export async function OpeningRoute({ site, params }: { site: SiteKey } & Params<'id'>) {
  const { id } = await params;
  const o = await getOpening(id);
  if (!o || !o.is_open) notFound();
  // Casting calls are handled by the casting app now; old links go there.
  if (o.kind === 'casting') redirect(`${env.castingUrl}/casting`);
  const c = SITE_CONFIG[site];
  return (
    <>
      <PageHead kicker={`${o.kind} · ${o.location ?? 'Anywhere'}`} title={o.title} intro={o.body ?? undefined} />
      <section className="nm-wrap page-body form-panel">
        <SiteForm action={submitForm} form="application" division={c.division} openingId={o.id}
          submitLabel="Apply" successTitle="Application sent"
          fields={[{ name: 'name', label: 'Your name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true },
            { name: 'phone', label: 'Phone', type: 'tel' }, { name: 'portfolio', label: 'Portfolio', type: 'url' },
            ...o.questions.map((q) => ({ name: `q_${q.id}`, label: q.label, type: q.type, required: q.required, wide: true })),
            { name: 'message', label: 'Why you', type: 'textarea', required: true }]} />
      </section>
    </>
  );
}

export async function ContactPage({ site }: { site: SiteKey }) {
  const c = SITE_CONFIG[site];
  return (
    <>
      <PageHead kicker={c.name} title={c.form.title} intro={c.form.intro} />
      <section className="nm-wrap page-body form-panel">
        <SiteForm action={submitForm} form={c.form.form} division={c.division} fields={c.form.fields} submitLabel={c.form.submit} successTitle={c.form.success} />
      </section>
    </>
  );
}

export async function PodcastPage({ site }: { site: SiteKey }) {
  const eps = await listPodcasts();
  return (
    <>
      <PageHead kicker="Northem podcast" title="Behind the work" intro={eps.length ? 'We sit down after a project and talk about what really happened.' : 'No episodes yet. When we record one, it lands here.'} />
      {eps.length ? <section className="nm-wrap page-body"><PodcastList items={eps} showProject /></section> : null}
    </>
  );
}

export const siteMeta = (site: SiteKey, title: string): Metadata => ({ title, description: SITE_CONFIG[site].description });
