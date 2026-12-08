import type { FacetKey } from './vocab';

export type Visibility = 'everyone' | 'org' | 'private';
export type Review = 'pending' | 'approved' | 'rejected';

export interface Film {
  id: string;
  created_by: string;
  org_id: string | null;
  visibility: Visibility;
  title: string;
  year: number | null;
  kind: string;
  is_own: boolean;
  director: string | null;
  cinematographer: string | null;
  production_designer: string | null;
  costume_designer: string | null;
  editor: string | null;
  colourist: string | null;
  gaffer: string | null;
  studio: string | null;
  country: string | null;
  genres: string[];
  aspect_ratio: string | null;
  camera: string | null;
  lenses: string | null;
  film_stock: string | null;
  synopsis: string | null;
  imdb_id: string | null;
  review_status?: Review;
  review_note?: string | null;
  created_at: string;
}

export type FilmRef = Pick<Film, 'id' | 'title' | 'year' | 'director' | 'cinematographer' | 'kind' | 'is_own'>;

export interface Shot {
  id: string;
  film_id: string;
  created_by: string;
  pack_id?: string | null;
  review_status?: Review;
  storage_path: string;
  thumb_path?: string | null;
  file_hash?: string | null;
  width: number | null;
  height: number | null;
  palette: string[];
  hue: string | null;
  timecode: string | null;
  scene: string | null;
  description: string | null;
  how: string | null;
  tags: string[];
  camera: string | null;
  lens: string | null;
  lens_type: string | null;
  focal_mm: number | null;
  aperture: string | null;
  shutter: string | null;
  iso: number | null;
  fps: number | null;
  filters: string | null;
  film_stock: string | null;
  aspect_ratio: string | null;
  frame_size: string | null;
  shot_type: string | null;
  angle: string | null;
  composition: string | null;
  movement: string | null;
  people: number | null;
  light_quality: string | null;
  light_key: string | null;
  light_direction: string | null;
  light_source: string | null;
  colour_tone: string | null;
  lighting_notes: string | null;
  int_ext: string | null;
  time_of_day: string | null;
  location_type: string | null;
  location: string | null;
  created_at: string;
  film: FilmRef;
}

export interface Collection {
  id: string;
  owner_id: string;
  org_id: string | null;
  visibility: Visibility;
  name: string;
  description: string | null;
  cinderra_board_id: string | null;
  share_token?: string | null;
  created_at: string;
  updated_at: string;
  count: number;
  cover: string[];
}

export type Facets = Record<'camera' | 'lens' | 'film_stock' | 'aspect_ratio' | 'tags', [string, number][]> & { total: number };

export interface Query {
  q: string;
  film: string;
  hue: string[];
  focal: string;
  aspect: string;
  camera: string;
  lens: string;
  stock: string;
  tag: string;
  sort: 'new' | 'film' | 'focal';
  page: number;
  facets: Partial<Record<FacetKey, string[]>>;
}

/** One upload of stills for one film, reviewed as a unit when the film is public. */
export interface Pack {
  id: string;
  film_id: string;
  submitted_by: string;
  status: Review;
  note: string | null;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  film: Pick<Film, 'id' | 'title' | 'year' | 'director' | 'cinematographer' | 'visibility' | 'review_status' | 'imdb_id' | 'kind'>;
  shots: Shot[];
  submitter?: string;
}

/** A note on a still, optionally pointing at a spot (x, y) or a box (x, y, w, h), as fractions of the frame. */
export interface Note {
  id: string;
  shot_id: string;
  author_id: string;
  body: string;
  shared: boolean;
  x: number | null; y: number | null; w: number | null; h: number | null;
  colour: string | null;
  created_at: string;
  updated_at: string;
  author?: string;
  mine?: boolean;
}

/** What a signed-out visitor may see of a film. */
export interface PublicFilm {
  film: Film;
  shots: (Pick<Shot, 'id' | 'storage_path' | 'thumb_path' | 'width' | 'height' | 'palette' | 'hue' | 'scene' | 'description' | 'focal_mm' | 'aperture' | 'frame_size' | 'shot_type' | 'light_key' | 'int_ext' | 'time_of_day' | 'camera' | 'lens' | 'film_stock' | 'aspect_ratio' | 'tags'>)[];
  total: number;
}
export interface PublicFilmRef { id: string; title: string; year: number | null; director: string | null; cinematographer: string | null; kind: string; updated_at: string; shots: number; cover: string | null }
