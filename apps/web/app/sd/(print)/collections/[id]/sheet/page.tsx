import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCollection, stillUrl } from '@/shots/data';
import { FRAME_SIZE, LIGHT_KEY, label } from '@/shots/vocab';
import { PrintButton } from '@/shots/ui/print-button';

export async function generateMetadata(props: PageProps<'/sd/collections/[id]/sheet'>): Promise<Metadata> {
  const r = await getCollection((await props.params).id);
  return { title: r ? `${r.collection.name}: contact sheet` : 'Contact sheet' };
}

/** A printable contact sheet: four across, with film, scene and the key numbers under each still. */
export default async function Sheet(props: PageProps<'/sd/collections/[id]/sheet'>) {
  const r = await getCollection((await props.params).id);
  if (!r) notFound();
  const { collection: c, shots } = r;
  const films = new Set(shots.map((s) => s.film_id)).size;
  return (
    <main className="sheet">
      <header>
        <div>
          <h1>{c.name}</h1>
          <p>{shots.length} stills from {films} {films === 1 ? 'film' : 'films'}{c.description ? ` · ${c.description}` : ''}</p>
        </div>
        <div className="sheet-meta">
          <span>Stillroom · sd.northem.group</span>
          <span>{new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          <PrintButton />
        </div>
      </header>
      <ol>
        {shots.map((s, i) => {
          const tech = [s.focal_mm ? `${Number(s.focal_mm)}mm` : null, s.aperture, label(FRAME_SIZE, s.frame_size), label(LIGHT_KEY, s.light_key), s.camera].filter(Boolean).join(' · ');
          return (
            <li key={s.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={stillUrl(s.storage_path)} alt="" />
              <div><b>{String(i + 1).padStart(2, '0')}</b> {s.film.title}{s.film.year ? ` (${s.film.year})` : ''}</div>
              {s.scene ? <div>{s.scene}</div> : null}
              {tech ? <div className="t">{tech}</div> : null}
              {s.film.cinematographer ? <div className="t">DP {s.film.cinematographer}</div> : null}
            </li>
          );
        })}
      </ol>
      <footer>Stills belong to the people who made the films. For reference only.</footer>
    </main>
  );
}
