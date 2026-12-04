import { getDivisions, listOpenings, listProjects } from '@northem/core/queries';
import { siteUrl } from '@northem/core/env';
import { OpeningList, ProjectGrid } from '@northem/ui/public';
import { SiteForm } from '@northem/ui/forms';
import { submitForm } from '@/actions';
import { SITE_CONFIG } from '@/sites';
import { Kinetic } from '@/bits';
import { TOOLS } from '@/tools';

export const revalidate = 60;

const WHAT = [
  ['Websites', 'Fast, plain sites you can edit yourself after we leave.'],
  ['Apps', 'Accounts, roles, payments and phones, built on boring, well-known parts.'],
  ['Internal tools', 'The spreadsheet that runs your company, turned into something nobody is scared to touch.'],
  ['Platforms', 'Many companies, one codebase. The Northem suite runs this way.'],
];

const HOW = [
  ['Day 1', 'A call. What hurts, who uses it, what done looks like.'],
  ['Week 1', 'Something you can click. We argue about the real thing, not a document.'],
  ['Every week', 'Small releases. Every change gets a preview link for your phone.'],
  ['After launch', 'We keep it running. You own the code and the accounts.'],
];

export default async function DevHome() {
  const [divisions, projects, openings] = await Promise.all([getDivisions(), listProjects('development', 9), listOpenings('development')]);
  const c = SITE_CONFIG.dev;
  return (
    <>
      <section className="d-hero nm-wrap">
        <p className="d-path k-fade" aria-hidden>~/northem/development <span>main</span></p>
        <Kinetic className="d-h1" lines={[<>We build</>, <>the software</>, <><span className="d-hl">film people</span> use.</>]} />
        <div className="d-hero-foot k-fade">
          <p className="d-lede">Screenplay Studio, Graphite, Cinderra, Philia and the casting app all came out of this room. We build for other people too: sites, apps, tools and whole platforms.</p>
          <p className="x-cta" style={{ margin: 0 }}>
            <a className="x-btn" href="/contact">Start a project</a>
            <a className="x-more" href="#products">See what we ship</a>
          </p>
        </div>
      </section>

      <section id="products" className="nm-wrap x-sec" aria-labelledby="products-h">
        <div className="x-head">
          <h2 id="products-h" className="x-h2" data-reveal>Ours. In daily use.</h2>
          <a href={siteUrl('landing', '/pro')} className="x-more">Northem Pro unlocks Pro in all of them</a>
        </div>
        <ul className="ti d-ti" data-stagger>
          {TOOLS.map((t) => (
            <li key={t.slug}>
              {t.url
                ? <a href={t.url}><strong>{t.name}</strong><span>{t.line}</span><small>{t.url.replace('https://', '')} ↗</small></a>
                : <div className="ti-soon"><strong>{t.name}</strong><span>{t.line}</span><small>soon</small></div>}
            </li>
          ))}
        </ul>
      </section>

      <section className="nm-wrap x-sec" aria-labelledby="what">
        <h2 id="what" className="x-h2" data-reveal>What we build for you</h2>
        <ul className="d-what" data-stagger>{WHAT.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ul>
      </section>

      {projects.length ? (
        <section className="nm-wrap x-sec" aria-labelledby="work">
          <div className="x-head"><h2 id="work" className="x-h2" data-reveal>Shipped</h2><a href="/work" className="x-more">Everything</a></div>
          <ProjectGrid projects={projects} divisions={divisions} site="dev" variant="frames" />
        </section>
      ) : null}

      <section className="nm-wrap x-sec" aria-labelledby="how">
        <h2 id="how" className="x-h2" data-reveal>How it runs</h2>
        <ol className="d-steps" data-stagger>{HOW.map(([t, d]) => <li key={t}><code>{t}</code><span>{d}</span></li>)}</ol>
        <p className="d-stack">Mostly <code>TypeScript</code>, <code>Next.js</code> and <code>Postgres</code> on the web, <code>Swift</code> on Apple. Got a stack already? We’ll work in yours.</p>
      </section>

      {openings.length ? (
        <section className="nm-wrap x-sec" aria-labelledby="roles">
          <div className="x-head"><h2 id="roles" className="x-h2" data-reveal>Hiring</h2><a href="/join" className="x-more">Open application</a></div>
          <OpeningList openings={openings} />
        </section>
      ) : null}

      <section className="nm-wrap x-sec x-split" aria-labelledby="brief">
        <div>
          <h2 id="brief" className="x-h2" data-reveal>What should<br />go away?</h2>
          <p className="x-lede" style={{ marginTop: 20 }}>{c.form.intro}</p>
        </div>
        <SiteForm action={submitForm} form={c.form.form} division={c.division} fields={c.form.fields} submitLabel={c.form.submit} successTitle={c.form.success} />
      </section>
    </>
  );
}
