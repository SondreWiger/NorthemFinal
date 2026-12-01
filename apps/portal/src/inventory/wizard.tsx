'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CONDITION_LABEL, INV_CONDITIONS, INV_POWER, POWER_LABEL, type InvCondition, type InvPower } from '@northem/core/inventory';
import { wizardCreate, wizardNextCode } from '../../app/(app)/inventory/actions';

type Kit = { code: number; name: string; color: string | null; count: number };
type Cat = { code: number; name: string; icon: string | null };
type Project = { id: string; title: string };
type Photo = { file: File; url: string };

const STEPS = ['Photo', 'Name', 'Category', 'Kit', 'Details', 'Check'] as const;
const pad = (n: number) => String(n).padStart(2, '0');

/** Phone photos are 5–12 MB; shrink them to 2000 px JPEG before upload so it is quick on mobile data. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.size < 900_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.85));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch { return file; }
}

/**
 * Adding gear one question at a time, built for a phone in one hand and the
 * item in the other: photo first, then name, category, kit, optional details
 * and a check screen showing the code it will get. "Add another" keeps the
 * kit and category, and the batch can be printed in one go at the end.
 */
export function AddGearWizard({ kits, categories, projects, canManage, initialKit, parent }: {
  kits: Kit[]; categories: Cat[]; projects: Project[]; canManage: boolean; initialKit?: number;
  /** Adding the contents of a set (a DJI Mic 2's transmitters): each new item goes into it. */
  parent?: { id: string; code: string; name: string };
}) {
  const [step, setStep] = useState(0);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [cat, setCat] = useState<number | null>(null);
  const [kit, setKit] = useState<number | null>(initialKit ?? null);
  const [newKit, setNewKit] = useState<string | null>(null);
  const [serial, setSerial] = useState('');
  const [condition, setCondition] = useState<InvCondition>('good');
  const [power, setPower] = useState<InvPower>('none');
  const [value, setValue] = useState('');
  const [copies, setCopies] = useState(1);
  const [project, setProject] = useState('');
  const [tags, setTags] = useState('');
  const [notes, setNotes] = useState('');
  const [nextCode, setNextCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [batch, setBatch] = useState<{ code: string; name: string }[]>([]);
  const [done, setDone] = useState<{ codes: string[] } | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);

  // The batch survives a reload, so a long session of adding gear is not lost.
  useEffect(() => { try { const b = sessionStorage.getItem('inv-batch'); if (b) setBatch(JSON.parse(b)); } catch { /* ignore */ } }, []);
  useEffect(() => { try { sessionStorage.setItem('inv-batch', JSON.stringify(batch)); } catch { /* ignore */ } }, [batch]);
  useEffect(() => { if (step === 1) setTimeout(() => nameRef.current?.focus(), 50); }, [step]);
  useEffect(() => {
    setNextCode(null);
    if (cat == null) return;
    if (newKit != null) { setNextCode(null); return; }
    if (kit == null) return;
    let live = true;
    wizardNextCode(kit, cat).then((c) => { if (live) setNextCode(c); });
    return () => { live = false; };
  }, [kit, cat, newKit]);

  const kitName = newKit != null ? (newKit || 'New kit') : kits.find((k) => k.code === kit)?.name;
  const catRow = categories.find((c) => c.code === cat);
  const canNext = [true, name.trim().length > 0, cat != null, kit != null || (newKit != null && newKit.trim().length > 0), true, true][step];
  const preview = useMemo(() => photos[0]?.url, [photos]);

  async function addPhotos(list: FileList | null) {
    if (!list?.length) return;
    const files = await Promise.all(Array.from(list).slice(0, 8).map(shrink));
    setPhotos((p) => [...p, ...files.map((file) => ({ file, url: URL.createObjectURL(file) }))].slice(0, 8));
  }

  async function save() {
    setBusy(true); setError('');
    const fd = new FormData();
    fd.set('name', name.trim()); fd.set('brand', brand); fd.set('model', model); fd.set('serial', serial);
    fd.set('category_code', String(cat ?? 9));
    if (newKit != null) fd.set('new_kit_name', newKit.trim()); else fd.set('kit_code', String(kit ?? 0));
    fd.set('condition', condition); fd.set('power', power); fd.set('value_nok', value); fd.set('copies', String(copies)); fd.set('project_id', project);
    fd.set('tags', tags); fd.set('description', notes);
    if (parent) fd.set('parent_id', parent.id);
    photos.forEach((p) => fd.append('photos', p.file));
    try {
      const r = await wizardCreate(fd);
      if (!r.ok) { setError(r.error); return; }
      setBatch((b) => [...b, ...r.codes.map((code, i) => ({ code, name: copies > 1 ? `${name} #${i + 1}` : name }))]);
      setDone({ codes: r.codes });
      if (newKit != null) { setKit(Number(r.codes[0].slice(0, 2))); setNewKit(null); }
    } catch { setError('Could not save. Check the connection and try again.'); }
    finally { setBusy(false); }
  }

  function another() {
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    setPhotos([]); setName(''); setBrand(''); setModel(''); setSerial(''); setValue(''); setCopies(1); setNotes(''); setTags('');
    setCondition('good'); setDone(null); setError(''); setStep(0);
  }

  if (!canManage) return <p className="notice notice-bad">You need the &quot;Manage gear inventory&quot; permission to add gear. Ask an admin.</p>;

  if (done) {
    const labelHref = `/inventory/labels?codes=${done.codes.join(',')}`;
    return (
      <div className="wiz">
        <div className="wiz-done">
          <span className="wiz-done-tick" aria-hidden>✓</span>
          <h2>Added {done.codes.length === 1 ? done.codes[0] : `${done.codes.length} items`}</h2>
          <p className="muted">{name}{kitName ? ` · ${kitName}` : ''}</p>
          <div className="wiz-codes">{done.codes.map((c) => <a key={c} href={`/inventory/${c}`} className="inv-code inv-code-big"><b>{c.slice(0, 2)}</b><i>{c[2]}</i><b>{c.slice(3)}</b></a>)}</div>
        </div>
        <div className="wiz-actions-col">
          <button className="btn btn-primary wiz-big" onClick={another}>Add another to {parent ? parent.name : kitName ?? 'this kit'}</button>
          {parent ? <a className="btn wiz-big" href={`/inventory/${parent.code}`}>Done, back to {parent.name}</a> : null}
          {done.codes.length === 1 && !parent ? <a className="btn wiz-big" href={`/inventory/new?parent=${done.codes[0]}`}>It&apos;s a set: add what&apos;s inside it</a> : null}
          <a className="btn wiz-big" href={labelHref}>Print {done.codes.length === 1 ? 'its label' : 'these labels'}</a>
          {batch.length > done.codes.length ? (
            <a className="btn wiz-big" href={`/inventory/labels?codes=${batch.map((b) => b.code).join(',')}`}>Print all {batch.length} added this session</a>
          ) : null}
          <a className="btn btn-ghost" href={`/inventory/${done.codes[0]}`}>Open it</a>
          {batch.length ? <button className="btn btn-ghost btn-sm" onClick={() => setBatch([])}>Start a new session</button> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="wiz">
      <ol className="wiz-steps" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s} className={i === step ? 'is-now' : i < step ? 'is-done' : ''}>
            <button type="button" onClick={() => i < step && setStep(i)} disabled={i > step} aria-current={i === step ? 'step' : undefined}>
              <span>{i < step ? '✓' : i + 1}</span><small>{s}</small>
            </button>
          </li>
        ))}
      </ol>
      {parent ? <p className="notice wiz-into">Going into the set <a href={`/inventory/${parent.code}`}><strong>{parent.code} {parent.name}</strong></a>. It goes along when the set is booked or checked out.</p> : null}
      {batch.length ? <p className="small muted wiz-batch">{batch.length} added this session · <a href={`/inventory/labels?codes=${batch.map((b) => b.code).join(',')}`}>print their labels</a></p> : null}

      <section className="wiz-card">
        {step === 0 ? (
          <>
            <h2>Take a photo</h2>
            <p className="muted">So everyone knows what it looks like. You can skip this and add photos later.</p>
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void addPhotos(e.target.files); e.target.value = ''; }} />
            <input ref={libraryRef} type="file" accept="image/*" multiple hidden onChange={(e) => { void addPhotos(e.target.files); e.target.value = ''; }} />
            {photos.length ? (
              <div className="wiz-photos">
                {photos.map((p, i) => (
                  <figure key={p.url}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt="" />
                    <button type="button" aria-label="Remove photo" onClick={() => { URL.revokeObjectURL(p.url); setPhotos((x) => x.filter((_, j) => j !== i)); }}>✕</button>
                    {i === 0 ? <figcaption>Cover</figcaption> : null}
                  </figure>
                ))}
              </div>
            ) : (
              <button type="button" className="wiz-shutter" onClick={() => cameraRef.current?.click()}>
                <span aria-hidden>◉</span>Open camera
              </button>
            )}
            <div className="row" style={{ gap: 8 }}>
              {photos.length ? <button type="button" className="btn" onClick={() => cameraRef.current?.click()}>Take another</button> : null}
              <button type="button" className="btn btn-ghost" onClick={() => libraryRef.current?.click()}>Choose from photos</button>
            </div>
          </>
        ) : null}

        {step === 1 ? (
          <>
            {preview ? /* eslint-disable-next-line @next/next/no-img-element */ <img className="wiz-mini" src={preview} alt="" /> : null}
            <h2>What is it?</h2>
            <div className="field"><label htmlFor="wiz-name">Name</label>
              <input id="wiz-name" ref={nameRef} className="wiz-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Top handle, FX6 body, V-mount battery" maxLength={200}
                enterKeyHint="next" onKeyDown={(e) => { if (e.key === 'Enter' && name.trim()) setStep(2); }} /></div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="wiz-brand">Brand</label><input id="wiz-brand" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Sony" /></div>
              <div className="field"><label htmlFor="wiz-model">Model</label><input id="wiz-model" value={model} onChange={(e) => setModel(e.target.value)} placeholder="FX6" /></div>
            </div>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <h2>Which category?</h2>
            <p className="muted">This is the middle digit of its code.</p>
            <div className="wiz-tiles">
              {categories.map((c) => (
                <button key={c.code} type="button" className={`wiz-tile${cat === c.code ? ' is-on' : ''}`} onClick={() => { setCat(c.code); setTimeout(() => setStep(3), 140); }}>
                  <span className="wiz-tile-icon" aria-hidden>{c.icon ?? '◇'}</span>
                  <strong>{c.name}</strong><small>{c.code}</small>
                </button>
              ))}
            </div>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <h2>Which kit does it live in?</h2>
            <p className="muted">The case or set it travels with. These are the first two digits.</p>
            <div className="wiz-tiles wiz-tiles-kits">
              {kits.map((k) => (
                <button key={k.code} type="button" className={`wiz-tile${kit === k.code && newKit == null ? ' is-on' : ''}`} style={{ ['--kit' as string]: k.color ?? 'var(--line-2)' }}
                  onClick={() => { setKit(k.code); setNewKit(null); setTimeout(() => setStep(4), 140); }}>
                  <span className="inv-kit-no">{pad(k.code)}</span>
                  <strong>{k.name}</strong><small>{k.count} item{k.count === 1 ? '' : 's'}</small>
                </button>
              ))}
              <button type="button" className={`wiz-tile wiz-tile-new${newKit != null ? ' is-on' : ''}`} onClick={() => setNewKit(newKit ?? '')}>
                <span className="wiz-tile-icon" aria-hidden>+</span><strong>New kit</strong><small>Make one now</small>
              </button>
            </div>
            {newKit != null ? (
              <div className="field" style={{ marginTop: 12 }}><label htmlFor="wiz-kit">Name of the new kit</label>
                <input id="wiz-kit" className="wiz-input" value={newKit} onChange={(e) => setNewKit(e.target.value)} placeholder="Camera kit B" autoFocus maxLength={80} />
                <small>It gets the next free kit number.</small></div>
            ) : null}
          </>
        ) : null}

        {step === 4 ? (
          <>
            <h2>A few details</h2>
            <p className="muted">All optional. Skip ahead if you are in a hurry.</p>
            <div className="field"><label>Condition</label>
              <div className="wiz-chips">{INV_CONDITIONS.map((c) => <button key={c} type="button" className={`badge${condition === c ? ' badge-accent' : ''}`} onClick={() => setCondition(c)}>{CONDITION_LABEL[c]}</button>)}</div></div>
            <div className="field"><label>Battery</label>
              <div className="wiz-chips">{INV_POWER.map((p) => <button key={p} type="button" className={`badge${power === p ? ' badge-accent' : ''}`} onClick={() => setPower(p)}>{POWER_LABEL[p]}</button>)}</div>
              <small>Batteries and battery-powered gear show up on the charging list.</small></div>
            <div className="field"><label>How many identical ones</label>
              <div className="wiz-stepper">
                <button type="button" className="btn" onClick={() => setCopies((n) => Math.max(1, n - 1))} aria-label="Fewer">−</button>
                <strong>{copies}</strong>
                <button type="button" className="btn" onClick={() => setCopies((n) => Math.min(20, n + 1))} aria-label="More">+</button>
              </div>
              <small>{copies > 1 ? `Each gets its own number and label, named #1 to #${copies}.` : 'For batteries, cables and the like, add them all at once.'}</small></div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="wiz-serial">Serial number</label><input id="wiz-serial" value={serial} onChange={(e) => setSerial(e.target.value)} autoCapitalize="characters" /></div>
              <div className="field"><label htmlFor="wiz-value">Value (NOK)</label><input id="wiz-value" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, ''))} /></div>
            </div>
            <div className="field"><label htmlFor="wiz-project">Production</label>
              <select id="wiz-project" value={project} onChange={(e) => setProject(e.target.value)}><option value="">None</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
            <div className="field"><label htmlFor="wiz-tags">Tags</label><input id="wiz-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="v-mount, 4k" /></div>
            <div className="field"><label htmlFor="wiz-notes">Notes</label><textarea id="wiz-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What is in it, quirks, how to pack it" /></div>
          </>
        ) : null}

        {step === 5 ? (
          <>
            <h2>Look right?</h2>
            <div className="wiz-review">
              {preview ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={preview} alt="" /> : <span className="wiz-review-ph" aria-hidden>{catRow?.icon ?? '◇'}</span>}
              <div>
                <strong className="wiz-review-name">{name}{copies > 1 ? ` × ${copies}` : ''}</strong>
                <span className="muted">{[brand, model].filter(Boolean).join(' ')}</span>
                {nextCode ? (
                  <span className="inv-code inv-code-big"><b>{nextCode.slice(0, 2)}</b><i>{nextCode[2]}</i><b>{nextCode.slice(3)}</b></span>
                ) : <span className="small muted">Code: kit {newKit != null ? 'new' : pad(kit ?? 0)}, category {cat}, next free number</span>}
              </div>
            </div>
            <dl className="inv-dl">
              <dt>Category</dt><dd><button type="button" className="link-btn" onClick={() => setStep(2)}>{catRow?.icon} {catRow?.name}</button></dd>
              <dt>Kit</dt><dd><button type="button" className="link-btn" onClick={() => setStep(3)}>{newKit != null ? `New: ${newKit}` : `${pad(kit ?? 0)} ${kitName}`}</button></dd>
              {parent ? <><dt>In set</dt><dd>{parent.code} {parent.name}</dd></> : null}
              <dt>Condition</dt><dd>{CONDITION_LABEL[condition]}</dd>
              {power !== 'none' ? <><dt>Battery</dt><dd>{POWER_LABEL[power]}</dd></> : null}
              <dt>Photos</dt><dd>{photos.length || 'None'}</dd>
              {serial ? <><dt>Serial</dt><dd className="mono">{serial}</dd></> : null}
              {value ? <><dt>Value</dt><dd>{Number(value).toLocaleString('nb-NO')} kr</dd></> : null}
              {project ? <><dt>Production</dt><dd>{projects.find((p) => p.id === project)?.title}</dd></> : null}
            </dl>
          </>
        ) : null}

        {error ? <p className="notice notice-bad" role="alert">{error}</p> : null}
      </section>

      <div className="wiz-nav">
        {step > 0 ? <button type="button" className="btn wiz-big" onClick={() => setStep(step - 1)}>Back</button> : <a className="btn btn-ghost wiz-big" href="/inventory">Cancel</a>}
        {step < 5 ? (
          <button type="button" className="btn btn-primary wiz-big" disabled={!canNext} onClick={() => setStep(step + 1)}>
            {step === 0 && !photos.length ? 'Skip' : step === 4 ? 'Check it' : 'Next'}
          </button>
        ) : (
          <button type="button" className="btn btn-primary wiz-big" disabled={busy} onClick={save}>{busy ? (photos.length ? 'Uploading…' : 'Adding…') : copies > 1 ? `Add ${copies}` : 'Add gear'}</button>
        )}
      </div>
    </div>
  );
}
