import {
  ANGLE, ASPECTS, COLOUR_TONE, COMPOSITION, FILM_KIND, FRAME_SIZE, INT_EXT, LENS_TYPE, LIGHT_DIRECTION, LIGHT_KEY,
  LIGHT_QUALITY, LIGHT_SOURCE, MOVEMENT, SHOT_TYPE, TIME_OF_DAY, VISIBILITY, type Opt,
} from '@/vocab';
import type { Facets, Film, Shot } from '@/types';
import type { MyOrg } from '@/data';

type Vals = Partial<Record<string, unknown>>;

function Sel({ name, label, opts, v }: { name: string; label: string; opts: readonly Opt[]; v?: unknown }) {
  return (
    <label>{label}
      <select name={name} defaultValue={typeof v === 'string' ? v : ''}>
        <option value="">—</option>
        {opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
    </label>
  );
}
function Txt({ name, label, v, ph, list, type = 'text' }: { name: string; label: string; v?: unknown; ph?: string; list?: string; type?: string }) {
  return <label>{label}<input name={name} type={type} defaultValue={v == null ? '' : String(v)} placeholder={ph} list={list} inputMode={type === 'number' ? 'decimal' : undefined} /></label>;
}

/** Every shot field, grouped and numbered like the shot page. Used by edit and by batch upload. */
export function ShotFields({ v = {}, facets, batch }: { v?: Partial<Shot> | Vals; facets: Facets; batch?: boolean }) {
  const x = v as Vals;
  return (
    <>
      <datalist id="dl-camera">{facets.camera.map(([c]) => <option key={c} value={c} />)}</datalist>
      <datalist id="dl-lens">{facets.lens.map(([c]) => <option key={c} value={c} />)}</datalist>
      <datalist id="dl-stock">{facets.film_stock.map(([c]) => <option key={c} value={c} />)}</datalist>
      <datalist id="dl-aspect">{ASPECTS.map((a) => <option key={a} value={a} />)}</datalist>
      {batch ? null : (
        <fieldset className="fs">
          <legend><span className="mono">00</span>The shot</legend>
          <div className="fields">
            <Txt name="scene" label="Scene / moment" v={x.scene} ph="Pia at the kitchen window" />
            <Txt name="timecode" label="Timecode" v={x.timecode} ph="01:12:44" />
          </div>
          <label>Description<textarea name="description" rows={2} defaultValue={String(x.description ?? '')} placeholder="What happens in the frame" /></label>
        </fieldset>
      )}
      <fieldset className="fs">
        <legend><span className="mono">01</span>Camera</legend>
        <div className="fields">
          <Txt name="camera" label="Camera" v={x.camera} ph="ARRI Alexa 35" list="dl-camera" />
          <Txt name="lens" label="Lens" v={x.lens} ph="Cooke S4/i 40mm" list="dl-lens" />
          <Sel name="lens_type" label="Lens type" opts={LENS_TYPE} v={x.lens_type} />
          <Txt name="focal_mm" label="Focal length (mm)" v={x.focal_mm} ph="40" type="number" />
          <Txt name="aperture" label="Aperture" v={x.aperture} ph="T2.8" />
          <Txt name="shutter" label="Shutter" v={x.shutter} ph="180°" />
          <Txt name="iso" label="ISO / EI" v={x.iso} ph="800" type="number" />
          <Txt name="fps" label="Frame rate" v={x.fps} ph="24" type="number" />
          <Txt name="filters" label="Filters" v={x.filters} ph="1/8 Black Pro-Mist" />
          <Txt name="film_stock" label="Film stock" v={x.film_stock} ph="Kodak 5219" list="dl-stock" />
          <Txt name="aspect_ratio" label="Aspect ratio" v={x.aspect_ratio} ph="2.39" list="dl-aspect" />
        </div>
      </fieldset>
      <fieldset className="fs">
        <legend><span className="mono">02</span>Framing</legend>
        <div className="fields">
          <Sel name="frame_size" label="Size" opts={FRAME_SIZE} v={x.frame_size} />
          <Sel name="shot_type" label="Type" opts={SHOT_TYPE} v={x.shot_type} />
          <Sel name="angle" label="Angle" opts={ANGLE} v={x.angle} />
          <Sel name="composition" label="Composition" opts={COMPOSITION} v={x.composition} />
          <Sel name="movement" label="Movement" opts={MOVEMENT} v={x.movement} />
          <Txt name="people" label="People in frame" v={x.people} type="number" />
        </div>
      </fieldset>
      <fieldset className="fs">
        <legend><span className="mono">03</span>Light and colour</legend>
        <div className="fields">
          <Sel name="light_key" label="Lighting" opts={LIGHT_KEY} v={x.light_key} />
          <Sel name="light_quality" label="Quality" opts={LIGHT_QUALITY} v={x.light_quality} />
          <Sel name="light_direction" label="Direction" opts={LIGHT_DIRECTION} v={x.light_direction} />
          <Sel name="light_source" label="Source" opts={LIGHT_SOURCE} v={x.light_source} />
          <Sel name="colour_tone" label="Colour" opts={COLOUR_TONE} v={x.colour_tone} />
        </div>
        <label>Lighting notes<textarea name="lighting_notes" rows={2} defaultValue={String(x.lighting_notes ?? '')} placeholder="Key, fill, units, gels" /></label>
      </fieldset>
      <fieldset className="fs">
        <legend><span className="mono">04</span>Place and time</legend>
        <div className="fields">
          <Sel name="int_ext" label="Int / ext" opts={INT_EXT} v={x.int_ext} />
          <Sel name="time_of_day" label="Time of day" opts={TIME_OF_DAY} v={x.time_of_day} />
          <Txt name="location" label="Location" v={x.location} ph="Finse" />
          <Txt name="location_type" label="Kind of place" v={x.location_type} ph="kitchen, harbour, forest" />
        </div>
      </fieldset>
      <fieldset className="fs">
        <legend><span className="mono">05</span>How it was shot</legend>
        <label>How<textarea name="how" rows={3} defaultValue={String(x.how ?? '')} placeholder="Rigs, setups, tricks: what you’d tell another DP" /></label>
        <Txt name="tags" label="Tags (comma separated)" v={Array.isArray(x.tags) ? x.tags.join(', ') : ''} ph="window light, rain, loneliness" />
      </fieldset>
    </>
  );
}

export function FilmFields({ film, orgs }: { film?: Partial<Film>; orgs: MyOrg[] }) {
  const f = (film ?? {}) as Vals;
  return (
    <>
      <fieldset className="fs">
        <legend><span className="mono">01</span>The film</legend>
        <div className="fields">
          <label className="span2">Title<input name="title" required defaultValue={String(f.title ?? '')} placeholder="Title" /></label>
          <Txt name="year" label="Year" v={f.year} type="number" ph="2026" />
          <Sel name="kind" label="Kind" opts={FILM_KIND} v={f.kind ?? 'feature'} />
          <Txt name="country" label="Country" v={f.country} />
          <Txt name="aspect_ratio" label="Aspect ratio" v={f.aspect_ratio} ph="2.39" list="dl-aspect" />
        </div>
        <datalist id="dl-aspect">{ASPECTS.map((a) => <option key={a} value={a} />)}</datalist>
        <label className="check"><input type="checkbox" name="is_own" defaultChecked={Boolean(f.is_own)} /> Our own production</label>
      </fieldset>
      <fieldset className="fs">
        <legend><span className="mono">02</span>Who made it</legend>
        <div className="fields">
          <Txt name="director" label="Director" v={f.director} />
          <Txt name="cinematographer" label="Cinematographer" v={f.cinematographer} />
          <Txt name="production_designer" label="Production designer" v={f.production_designer} />
          <Txt name="costume_designer" label="Costume designer" v={f.costume_designer} />
          <Txt name="gaffer" label="Gaffer" v={f.gaffer} />
          <Txt name="colourist" label="Colourist" v={f.colourist} />
          <Txt name="editor" label="Editor" v={f.editor} />
          <Txt name="studio" label="Studio / company" v={f.studio} />
        </div>
      </fieldset>
      <fieldset className="fs">
        <legend><span className="mono">03</span>The kit</legend>
        <div className="fields">
          <Txt name="camera" label="Main camera" v={f.camera} ph="ARRI Alexa Mini LF" />
          <Txt name="lenses" label="Lenses" v={f.lenses} ph="Cooke S4/i" />
          <Txt name="film_stock" label="Film stock" v={f.film_stock} />
          <Txt name="genres" label="Genres" v={Array.isArray(f.genres) ? f.genres.join(', ') : ''} ph="drama, thriller" />
          <Txt name="imdb_id" label="IMDb id" v={f.imdb_id} ph="tt0000000" />
        </div>
        <label>About<textarea name="synopsis" rows={3} defaultValue={String(f.synopsis ?? '')} /></label>
      </fieldset>
      <fieldset className="fs">
        <legend><span className="mono">04</span>Who sees it</legend>
        <div className="fields">
          <Sel name="visibility" label="Visible to" opts={VISIBILITY} v={f.visibility ?? 'everyone'} />
          <label>Company
            <select name="org_id" defaultValue={String(f.org_id ?? orgs[0]?.id ?? '')}>
              <option value="">—</option>
              {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
        </div>
        <p className="mono dim">Everyone means anyone with a Northem account. Their stills follow the film.</p>
      </fieldset>
    </>
  );
}
