import { getDivisions, listOpenings, listProjects } from '@northem/core/queries';
import { OpeningList, ProjectGrid } from '@northem/ui/public';
import { SiteForm } from '@northem/ui/forms';
import { submitForm } from '@/actions';
import { SITE_CONFIG } from '@/sites';

export const revalidate = 60;

const WHAT = [
  ['Websites', 'Fast, plain sites that people can edit themselves after we leave.'],
  ['Web and mobile apps', 'Products with accounts, roles and payments, built on boring, well-known parts.'],
  ['Internal tools', 'The spreadsheet that runs your company, turned into something nobody is afraid to touch.'],
  ['Our own tools', 'Screenplay Studio, Graphite and Micron. We use them every day, which keeps us honest about the rest.'],
];

const HOW = [
  ['First call', 'We ask what hurts, who uses it and what done looks like. No form needed.'],
  ['Prototype', 'Something you can click within days, so we discuss the real thing instead of a document.'],
  ['Build', 'Small releases every week. Every change gets a preview link you can open on your phone.'],
  ['After launch', 'We keep it running and fix what breaks. You own the code and the accounts.'],
];

export default async function DevHome() {
  const [divisions, projects, openings] = await Promise.all([getDivisions(), listProjects('development', 9), listOpenings('development')]);
  const c = SITE_CONFIG.dev;
  return (
    <>
      <section className="h-hero nm-wrap">
        <h1>Software for people who make things.</h1>
        <p className="h-lede">Websites, apps, internal tools and platforms. We built Screenplay Studio, Graphite and Micron for ourselves first, so we know how it feels to depend on software that has to work on a deadline.</p>
        <p className="h-cta">
          <a className="nm-btn nm-btn-primary" href="/contact">Start a project</a>
          <a className="h-link" href="/work">See what we built</a>
        </p>
      </section>

      <section className="nm-wrap h-section d-first" aria-labelledby="products">
        <div className="h-head"><h2 id="products" className="h-h2">Products and client work</h2><a href="/work" className="h-link">Everything</a></div>
        <ProjectGrid projects={projects} divisions={divisions} site="dev" />
      </section>

      <section className="nm-wrap h-section" aria-labelledby="what">
        <h2 id="what" className="h-h2">What we build</h2>
        <dl className="h-rows">{WHAT.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
      </section>

      <section className="nm-wrap h-section" aria-labelledby="how">
        <h2 id="how" className="h-h2">How a project runs</h2>
        <dl className="h-rows">{HOW.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
        <p className="h-plain d-stack">We mostly write <strong>TypeScript</strong> with Next.js and Postgres on the web, and <strong>Swift</strong> on Apple platforms. If you already have a stack, we will usually work in yours.</p>
      </section>

      {openings.length ? (
        <section className="nm-wrap h-section" aria-labelledby="roles">
          <h2 id="roles" className="h-h2">Open roles</h2>
          <OpeningList openings={openings} />
        </section>
      ) : null}

      <section className="nm-wrap h-section h-split" aria-labelledby="brief">
        <div>
          <h2 id="brief" className="h-h2">{c.form.title}</h2>
          <p className="h-sub">{c.form.intro}</p>
        </div>
        <SiteForm action={submitForm} form={c.form.form} division={c.division} fields={c.form.fields} submitLabel={c.form.submit} successTitle={c.form.success} />
      </section>
    </>
  );
}
