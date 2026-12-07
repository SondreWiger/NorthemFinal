import type { Film, FilmRef, Shot } from './types';

/**
 * Demo library for previews without Supabase (local dev, screenshots). The
 * films are made up and the stills are drawn here as SVG, so nothing in the
 * demo is someone else's picture.
 */

export const DEMO_USER = '00000000-0000-0000-0000-0000000000d0';

type Scene = 'horizon' | 'window' | 'neon' | 'face' | 'forest' | 'road' | 'sea' | 'stairs';

function f(id: number, title: string, year: number, director: string, dp: string, extra: Partial<Film> = {}): Film {
  return {
    id: `f000000${id}-0000-4000-8000-000000000000`, created_by: DEMO_USER, org_id: null, visibility: 'everyone',
    title, year, kind: 'feature', is_own: false, director, cinematographer: dp, production_designer: null,
    costume_designer: null, editor: null, colourist: null, gaffer: null, studio: null, country: 'Norway', genres: [],
    aspect_ratio: '2.39', camera: null, lenses: null, film_stock: null, synopsis: null, imdb_id: null,
    created_at: `2026-11-${10 + id}T10:00:00Z`, ...extra,
  };
}

export const DEMO_FILMS: Film[] = [
  f(1, 'Erotomania', 2026, 'Northem Productions', 'Northem camera team', { is_own: true, kind: 'short', aspect_ratio: '2.00', camera: 'ARRI Alexa Mini LF', lenses: 'Cooke S4/i', genres: ['drama', 'thriller'], synopsis: 'A Northem short. Stills from the camera test and the first block.' }),
  f(2, 'Kald Front', 2024, 'Ida Holm', 'Martin Aas', { camera: 'ARRI Alexa 35', lenses: 'Hawk V-Lite anamorphic', genres: ['thriller'], synopsis: 'Made-up demo title: a weather station, a storm, three people.' }),
  f(3, 'Neon Harbour', 2023, 'Jonas Berg', 'Selma Nyhus', { aspect_ratio: '1.85', camera: 'Sony Venice 2', lenses: 'Canon K35', genres: ['crime', 'neo-noir'], synopsis: 'Made-up demo title: night shifts on the docks.' }),
  f(4, 'The Long Light', 2022, 'Ane Vik', 'Tor Lunde', { aspect_ratio: '1.66', camera: 'Kodak 35mm', film_stock: 'Kodak Vision3 500T 5219', lenses: 'Zeiss Super Speed', genres: ['drama'], synopsis: 'Made-up demo title: a summer that never gets dark.' }),
  f(5, 'Spoke', 2025, 'Spoke Society TV', 'SSTV crew', { is_own: true, kind: 'documentary', aspect_ratio: '1.78', camera: 'RED Komodo-X', lenses: 'Sigma Cine primes', genres: ['sport'], synopsis: 'Mountain biking edits from the Productions action-sports channel.' }),
  f(6, 'Stille Rom', 2021, 'Kari Dahl', 'Eirik Moe', { aspect_ratio: '1.33', camera: 'ARRI Alexa Mini', lenses: 'Leitz Summilux-C', genres: ['drama', 'chamber piece'], synopsis: 'Made-up demo title: one apartment, one winter.' }),
];

const ref = (film: Film): FilmRef => ({ id: film.id, title: film.title, year: film.year, director: film.director, cinematographer: film.cinematographer, kind: film.kind, is_own: film.is_own });

const ratio = (a: string | null) => Number(a || '1.78');

function svg(scene: Scene, pal: string[], w: number, h: number, seed: number): string {
  const [a, b, c, d] = pal;
  const r = (n: number) => ((Math.sin(seed * 9.13 + n * 3.7) + 1) / 2);
  const x = Math.round(w * (0.25 + r(1) * 0.5));
  let body = '';
  switch (scene) {
    case 'horizon':
      body = `<rect width="${w}" height="${h}" fill="url(#g)"/><rect y="${h * 0.66}" width="${w}" height="${h * 0.34}" fill="${d}"/>
        <rect x="${x}" y="${h * 0.44}" width="${w * 0.018}" height="${h * 0.24}" rx="3" fill="#050505"/><circle cx="${x + w * 0.009}" cy="${h * 0.42}" r="${w * 0.014}" fill="#050505"/>
        <circle cx="${w * (0.15 + r(2) * 0.7)}" cy="${h * 0.6}" r="${h * 0.12}" fill="${c}" opacity=".55"/>`;
      break;
    case 'window':
      body = `<rect width="${w}" height="${h}" fill="${d}"/><rect x="${w * 0.55}" y="${h * 0.12}" width="${w * 0.22}" height="${h * 0.56}" fill="${c}"/>
        <rect x="${w * 0.655}" y="${h * 0.12}" width="${w * 0.01}" height="${h * 0.56}" fill="${d}"/><polygon points="${w * 0.55},${h * 0.68} ${w * 0.77},${h * 0.68} ${w * 0.6},${h} ${w * 0.2},${h}" fill="${c}" opacity=".22"/>
        <ellipse cx="${w * 0.34}" cy="${h * 0.45}" rx="${w * 0.06}" ry="${h * 0.11}" fill="#050505"/><rect x="${w * 0.27}" y="${h * 0.54}" width="${w * 0.14}" height="${h * 0.5}" rx="${w * 0.05}" fill="#050505"/>`;
      break;
    case 'neon':
      body = `<rect width="${w}" height="${h}" fill="#07070b"/><rect x="${w * 0.08}" y="${h * 0.18}" width="${w * 0.3}" height="${h * 0.04}" rx="6" fill="${a}"/><rect x="${w * 0.62}" y="${h * 0.3}" width="${w * 0.04}" height="${h * 0.3}" rx="6" fill="${b}"/>
        <rect y="${h * 0.7}" width="${w}" height="${h * 0.3}" fill="url(#g)" opacity=".5"/><rect x="${x}" y="${h * 0.4}" width="${w * 0.05}" height="${h * 0.45}" rx="${w * 0.02}" fill="#000"/><circle cx="${x + w * 0.025}" cy="${h * 0.36}" r="${w * 0.03}" fill="#000"/>
        <rect x="${w * 0.08}" y="${h * 0.76}" width="${w * 0.3}" height="${h * 0.02}" fill="${a}" opacity=".4"/><rect x="${w * 0.62}" y="${h * 0.8}" width="${w * 0.04}" height="${h * 0.12}" fill="${b}" opacity=".3"/>`;
      break;
    case 'face':
      body = `<rect width="${w}" height="${h}" fill="${d}"/><circle cx="${x}" cy="${h * 0.48}" r="${h * 0.36}" fill="url(#g)"/><circle cx="${x}" cy="${h * 0.48}" r="${h * 0.36}" fill="none" stroke="${c}" stroke-width="${h * 0.012}" opacity=".9"/>
        <rect x="${x - h * 0.3}" y="${h * 0.82}" width="${h * 0.6}" height="${h * 0.3}" rx="${h * 0.12}" fill="#050505"/>`;
      break;
    case 'forest':
      body = `<rect width="${w}" height="${h}" fill="url(#g)"/>${Array.from({ length: 11 }, (_, i) => `<rect x="${(i / 11) * w + r(i) * 30}" y="0" width="${w * (0.015 + r(i + 4) * 0.03)}" height="${h}" fill="${d}" opacity="${0.5 + r(i + 9) * 0.5}"/>`).join('')}
        <rect y="${h * 0.82}" width="${w}" height="${h * 0.18}" fill="${d}"/><rect x="${x}" y="${h * 0.58}" width="${w * 0.016}" height="${h * 0.24}" fill="#050505"/>`;
      break;
    case 'road':
      body = `<rect width="${w}" height="${h}" fill="${d}"/><polygon points="${w * 0.46},${h * 0.5} ${w * 0.54},${h * 0.5} ${w * 0.95},${h} ${w * 0.05},${h}" fill="#111"/><rect y="${h * 0.42}" width="${w}" height="${h * 0.08}" fill="url(#g)" opacity=".7"/>
        <circle cx="${w * 0.47}" cy="${h * 0.62}" r="${h * 0.035}" fill="${c}"/><circle cx="${w * 0.53}" cy="${h * 0.62}" r="${h * 0.035}" fill="${c}"/><circle cx="${w * 0.5}" cy="${h * 0.62}" r="${h * 0.2}" fill="${c}" opacity=".12"/>`;
      break;
    case 'sea':
      body = `<rect width="${w}" height="${h}" fill="url(#g)"/><rect y="${h * 0.55}" width="${w}" height="${h * 0.45}" fill="${d}"/>${Array.from({ length: 6 }, (_, i) => `<rect x="${r(i) * w * 0.7}" y="${h * (0.58 + i * 0.07)}" width="${w * 0.3}" height="2" fill="${c}" opacity=".4"/>`).join('')}
        <polygon points="${x},${h * 0.55} ${x + w * 0.05},${h * 0.36} ${x + w * 0.07},${h * 0.55}" fill="#050505"/>`;
      break;
    case 'stairs':
      body = `<rect width="${w}" height="${h}" fill="${d}"/>${Array.from({ length: 9 }, (_, i) => `<rect x="${w * 0.2 + i * w * 0.06}" y="${h * 0.85 - i * h * 0.08}" width="${w * 0.6}" height="${h * 0.012}" fill="${c}" opacity="${0.25 + i * 0.07}"/>`).join('')}
        <rect x="${w * 0.72}" y="${h * 0.1}" width="${w * 0.12}" height="${h * 0.8}" fill="url(#g)" opacity=".8"/><rect x="${w * 0.42}" y="${h * 0.38}" width="${w * 0.02}" height="${h * 0.16}" fill="#000"/>`;
      break;
  }
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="${seed}"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .13 0"/></filter>
    <filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="${(w * 0.0028).toFixed(1)}"/></filter>
    <radialGradient id="v" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".72"/></radialGradient>
    <radialGradient id="bl" cx="${(0.3 + (seed % 5) * 0.1).toFixed(2)}" cy=".35" r=".6"><stop offset="0" stop-color="${c}" stop-opacity=".22"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs>
    <g filter="url(#soft)">${body}</g><rect width="${w}" height="${h}" fill="url(#bl)"/><rect width="${w}" height="${h}" fill="url(#v)"/><rect width="${w}" height="${h}" filter="url(#n)"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(s.replace(/\s+/g, ' '))}`;
}

type Spec = [film: number, scene: Scene, palette: string, hue: string, extra: Partial<Shot>];

const SPECS: Spec[] = [
  [1, 'window', '#ffd9a0 #b8743a #ffe7c2 #140d08', 'orange', { scene: 'Pia at the kitchen window', frame_size: 'ms', shot_type: 'single', angle: 'eye', composition: 'left', movement: 'static', lens: 'Cooke S4/i 40mm', focal_mm: 40, aperture: 'T2', light_quality: 'soft', light_key: 'low_key', light_direction: 'side', light_source: 'tungsten', colour_tone: 'warm', int_ext: 'int', time_of_day: 'night', location: 'Grünerløkka, Oslo', location_type: 'apartment', how: 'One 1.2K HMI through 4x4 full grid outside the window, practicals dimmed to 30%.', tags: ['window light', 'loneliness'] }],
  [1, 'face', '#e9b48a #5a2a1a #ff8a4a #0b0706', 'orange', { scene: 'Robert, the phone call', frame_size: 'cu', shot_type: 'single', angle: 'eye', composition: 'right', movement: 'push', lens: 'Cooke S4/i 75mm', focal_mm: 75, aperture: 'T2.8', light_quality: 'soft', light_key: 'chiaroscuro', light_direction: 'side', light_source: 'practical', colour_tone: 'warm', int_ext: 'int', time_of_day: 'night', tags: ['close-up', 'phone'] }],
  [1, 'stairs', '#c7d4e0 #46576b #e5eef7 #0c1117', 'blue', { scene: 'Stairwell, the follow', frame_size: 'ws', shot_type: 'single', angle: 'high', composition: 'negative_space', movement: 'handheld', lens: 'Cooke S4/i 25mm', focal_mm: 25, aperture: 'T2.8', light_quality: 'hard', light_key: 'low_key', light_direction: 'top', light_source: 'fluorescent', colour_tone: 'cool', int_ext: 'int', time_of_day: 'night', tags: ['stairs', 'tension'] }],
  [2, 'horizon', '#9bb3c4 #e3e9ee #c9d6df #3a4249', 'neutral', { scene: 'Arrival at the station', frame_size: 'ews', shot_type: 'establishing', angle: 'eye', composition: 'thirds', movement: 'static', lens: 'Hawk V-Lite 35mm', lens_type: 'anamorphic', focal_mm: 35, aperture: 'T4', light_quality: 'soft', light_key: 'high_key', light_source: 'daylight', colour_tone: 'desaturated', int_ext: 'ext', time_of_day: 'day', location: 'Finse', location_type: 'mountain plateau', how: 'Overcast, no fill. Exposed for the snow, let the figure go to black.', tags: ['snow', 'isolation', 'scale'] }],
  [2, 'sea', '#5d7184 #b7c3cc #e7edf2 #1b232b', 'blue', { scene: 'The boat leaves', frame_size: 'ws', shot_type: 'clean', angle: 'eye', composition: 'right', movement: 'static', lens: 'Hawk V-Lite 50mm', lens_type: 'anamorphic', focal_mm: 50, aperture: 'T5.6', light_quality: 'soft', light_key: 'flat', light_source: 'daylight', colour_tone: 'cool', int_ext: 'ext', time_of_day: 'blue', tags: ['sea', 'departure'] }],
  [2, 'window', '#ffcf8a #6d4a2a #ffe0a8 #101215', 'yellow', { scene: 'Radio room', frame_size: 'mws', shot_type: 'single', angle: 'low', composition: 'frame_in_frame', movement: 'static', lens: 'Hawk V-Lite 28mm', lens_type: 'anamorphic', focal_mm: 28, aperture: 'T2.2', light_quality: 'hard', light_key: 'low_key', light_direction: 'back', light_source: 'mixed', colour_tone: 'mixed', int_ext: 'int', time_of_day: 'night', how: 'Tungsten practical in frame, 5600K moon through the window. Haze.', tags: ['haze', 'practicals'] }],
  [2, 'forest', '#cfd8dc #6b7c85 #e9eef0 #1d2529', 'neutral', { scene: 'Searching the tree line', frame_size: 'ws', shot_type: 'group', angle: 'eye', composition: 'deep_focus', movement: 'track', lens: 'Hawk V-Lite 40mm', lens_type: 'anamorphic', focal_mm: 40, aperture: 'T4', light_quality: 'soft', light_key: 'flat', light_source: 'daylight', colour_tone: 'desaturated', int_ext: 'ext', time_of_day: 'dawn', tags: ['fog', 'forest'] }],
  [3, 'neon', '#ff2d6f #1fd6ff #ff9ad0 #050508', 'pink', { scene: 'Dock gate, shift change', frame_size: 'mws', shot_type: 'single', angle: 'low', composition: 'symmetrical', movement: 'steadicam', lens: 'Canon K35 24mm', lens_type: 'vintage', focal_mm: 24, aperture: 'T1.5', light_quality: 'hard', light_key: 'low_key', light_direction: 'back', light_source: 'led', colour_tone: 'neon', int_ext: 'ext', time_of_day: 'night', location: 'Sjursøya', location_type: 'container port', how: 'Wet-down on the tarmac, two Astera tubes as signage, ISO 2500.', tags: ['neon', 'rain', 'night exterior'] }],
  [3, 'road', '#ff8b3d #2a1a3a #fff0c8 #07060b', 'orange', { scene: 'Car approaching', frame_size: 'ws', shot_type: 'pov', angle: 'eye', composition: 'centre', movement: 'static', lens: 'Canon K35 55mm', lens_type: 'vintage', focal_mm: 55, aperture: 'T1.3', light_quality: 'hard', light_key: 'silhouette', light_direction: 'back', light_source: 'mixed', colour_tone: 'warm', int_ext: 'ext', time_of_day: 'night', tags: ['headlights', 'flare'] }],
  [3, 'face', '#1fd6ff #0b2a3a #ff2d6f #040507', 'teal', { scene: 'Interrogation', frame_size: 'ecu', shot_type: 'reaction', angle: 'eye', composition: 'short_side', movement: 'static', lens: 'Canon K35 85mm', lens_type: 'vintage', focal_mm: 85, aperture: 'T1.8', light_quality: 'hard', light_key: 'chiaroscuro', light_direction: 'edge', light_source: 'led', colour_tone: 'neon', int_ext: 'int', time_of_day: 'night', tags: ['two-tone', 'rim light'] }],
  [3, 'neon', '#7d4bd1 #ff5a1f #c7a0ff #050508', 'purple', { scene: 'Back alley', frame_size: 'ws', shot_type: 'clean', angle: 'high', composition: 'negative_space', movement: 'crane', lens: 'Canon K35 18mm', lens_type: 'vintage', focal_mm: 18, aperture: 'T2', light_quality: 'hard', light_key: 'low_key', light_source: 'practical', colour_tone: 'neon', int_ext: 'ext', time_of_day: 'night', tags: ['alley', 'neon'] }],
  [4, 'horizon', '#ffb35c #ff6a3d #ffe1a1 #2a1608', 'orange', { scene: 'Midnight sun on the field', frame_size: 'ews', shot_type: 'establishing', angle: 'ground', composition: 'thirds', movement: 'static', lens: 'Zeiss Super Speed 25mm', focal_mm: 25, aperture: 'T2.8', film_stock: 'Kodak Vision3 500T 5219', light_quality: 'soft', light_key: 'silhouette', light_direction: 'back', light_source: 'daylight', colour_tone: 'warm', int_ext: 'ext', time_of_day: 'golden', location: 'Lofoten', location_type: 'field', how: '500T rated 400, no 85 filter, let the sun go amber.', tags: ['golden hour', 'silhouette', 'summer'] }],
  [4, 'sea', '#ffd07a #ff8c5a #fff4d6 #3a1d10', 'yellow', { scene: 'Swim at 2 a.m.', frame_size: 'ws', shot_type: 'two_shot', angle: 'eye', composition: 'left', movement: 'handheld', lens: 'Zeiss Super Speed 35mm', focal_mm: 35, aperture: 'T2', film_stock: 'Kodak Vision3 500T 5219', light_quality: 'soft', light_key: 'high_key', light_source: 'daylight', colour_tone: 'warm', int_ext: 'ext', time_of_day: 'golden', tags: ['sea', 'summer', 'grain'] }],
  [4, 'window', '#ffe9b8 #c98d4a #fff7e0 #2a1a10', 'yellow', { scene: 'Grandmother\'s kitchen', frame_size: 'mws', shot_type: 'single', angle: 'eye', composition: 'right', movement: 'static', lens: 'Zeiss Super Speed 50mm', focal_mm: 50, aperture: 'T2', film_stock: 'Kodak Vision3 500T 5219', light_quality: 'soft', light_key: 'high_key', light_direction: 'side', light_source: 'daylight', colour_tone: 'warm', int_ext: 'int', time_of_day: 'day', tags: ['window light', 'warm'] }],
  [4, 'forest', '#bfe08a #4f7a2a #e8f5c8 #12200a', 'green', { scene: 'Birch walk', frame_size: 'ws', shot_type: 'single', angle: 'eye', composition: 'deep_focus', movement: 'track', lens: 'Zeiss Super Speed 35mm', focal_mm: 35, aperture: 'T2.8', film_stock: 'Kodak Vision3 500T 5219', light_quality: 'soft', light_key: 'high_key', light_source: 'daylight', colour_tone: 'saturated', int_ext: 'ext', time_of_day: 'day', tags: ['forest', 'green'] }],
  [5, 'horizon', '#8fd0ff #2f6fd8 #e6f5ff #1b2a14', 'blue', { scene: 'Ridge line drop-in', frame_size: 'ews', shot_type: 'single', angle: 'low', composition: 'negative_space', movement: 'drone', lens: 'Sigma Cine 14mm', focal_mm: 14, aperture: 'T8', fps: 50, shutter: '1/100', light_quality: 'hard', light_key: 'high_key', light_source: 'daylight', colour_tone: 'saturated', int_ext: 'ext', time_of_day: 'day', location: 'Hafjell', location_type: 'bike park', how: 'FPV drone chasing the rider, ND16, 50 fps conformed to 25.', tags: ['mtb', 'drone', 'action'] }],
  [5, 'forest', '#7fbf6a #2c5a22 #d2f0b0 #0e1a0a', 'green', { scene: 'Root garden', frame_size: 'ms', shot_type: 'single', angle: 'ground', composition: 'thirds', movement: 'gimbal', lens: 'Sigma Cine 24mm', focal_mm: 24, aperture: 'T2', fps: 100, light_quality: 'mixed', light_key: 'high_key', light_source: 'daylight', colour_tone: 'saturated', int_ext: 'ext', time_of_day: 'day', tags: ['mtb', 'slow motion'] }],
  [5, 'road', '#ffb35c #8a3a1a #fff0c8 #1a0e06', 'orange', { scene: 'Night ride, headlamps', frame_size: 'ws', shot_type: 'group', angle: 'eye', composition: 'centre', movement: 'track', lens: 'Sigma Cine 35mm', focal_mm: 35, aperture: 'T1.5', iso: 3200, light_quality: 'hard', light_key: 'low_key', light_direction: 'front', light_source: 'led', colour_tone: 'warm', int_ext: 'ext', time_of_day: 'night', tags: ['mtb', 'night'] }],
  [6, 'window', '#e8eef2 #8a98a3 #ffffff #1a1d20', 'mono', { scene: 'Morning, snow light', frame_size: 'ms', shot_type: 'single', angle: 'eye', composition: 'symmetrical', movement: 'static', lens: 'Leitz Summilux-C 35mm', focal_mm: 35, aperture: 'T2', light_quality: 'soft', light_key: 'high_key', light_direction: 'front', light_source: 'daylight', colour_tone: 'bw', int_ext: 'int', time_of_day: 'day', how: 'Bounced daylight off the snow outside; a 12x12 ultrabounce on the floor.', tags: ['black and white', 'winter'] }],
  [6, 'face', '#d7d7d7 #3a3a3a #ffffff #0a0a0a', 'mono', { scene: 'She hears the door', frame_size: 'cu', shot_type: 'reaction', angle: 'eye', composition: 'centre', movement: 'static', lens: 'Leitz Summilux-C 65mm', focal_mm: 65, aperture: 'T1.4', light_quality: 'soft', light_key: 'chiaroscuro', light_direction: 'side', light_source: 'daylight', colour_tone: 'bw', int_ext: 'int', time_of_day: 'day', tags: ['black and white', 'close-up'] }],
  [6, 'stairs', '#bdbdbd #4a4a4a #f0f0f0 #0c0c0c', 'mono', { scene: 'The hallway', frame_size: 'ws', shot_type: 'clean', angle: 'eye', composition: 'frame_in_frame', movement: 'static', lens: 'Leitz Summilux-C 25mm', focal_mm: 25, aperture: 'T2.8', light_quality: 'hard', light_key: 'low_key', light_direction: 'top', light_source: 'practical', colour_tone: 'bw', int_ext: 'int', time_of_day: 'night', tags: ['black and white', 'corridor'] }],
  [2, 'road', '#9ec7e8 #2a3d55 #ffffff #0b1118', 'blue', { scene: 'Snowcat lights', frame_size: 'ws', shot_type: 'clean', angle: 'eye', composition: 'centre', movement: 'static', lens: 'Hawk V-Lite 75mm', lens_type: 'anamorphic', focal_mm: 75, aperture: 'T2.2', light_quality: 'hard', light_key: 'low_key', light_direction: 'front', light_source: 'mixed', colour_tone: 'cool', int_ext: 'ext', time_of_day: 'night', tags: ['snow', 'flare', 'night exterior'] }],
  [3, 'stairs', '#ff2d6f #3a0a1f #ff9ad0 #07040a', 'red', { scene: 'Club stairwell', frame_size: 'mws', shot_type: 'single', angle: 'low', composition: 'left', movement: 'handheld', lens: 'Canon K35 35mm', lens_type: 'vintage', focal_mm: 35, aperture: 'T1.5', light_quality: 'hard', light_key: 'low_key', light_direction: 'under', light_source: 'led', colour_tone: 'saturated', int_ext: 'int', time_of_day: 'night', tags: ['red', 'club'] }],
  [1, 'road', '#ffcf8a #3a2a1a #fff0c8 #0a0806', 'orange', { scene: 'Driving to the house', frame_size: 'ms', shot_type: 'insert', angle: 'eye', composition: 'centre', movement: 'static', lens: 'Cooke S4/i 32mm', focal_mm: 32, aperture: 'T2', light_quality: 'soft', light_key: 'low_key', light_source: 'practical', colour_tone: 'warm', int_ext: 'int_ext', time_of_day: 'night', tags: ['car', 'night'] }],
];

export const DEMO_SHOTS: Shot[] = SPECS.map(([fi, scene, pal, hue, extra], i) => {
  const film = DEMO_FILMS[fi - 1]!;
  const ar = ratio(film.aspect_ratio);
  const w = 1200;
  const h = Math.round(w / ar);
  const palette = pal.split(' ');
  return {
    id: `5${String(i + 1).padStart(7, '0')}-0000-4000-8000-000000000000`, film_id: film.id, created_by: DEMO_USER,
    storage_path: svg(scene, palette, w, h, i + 1), width: w, height: h, palette, hue,
    timecode: `01:${String((4 + i * 3) % 60).padStart(2, '0')}:${String((i * 17) % 60).padStart(2, '0')}`,
    scene: null, description: null, how: null, tags: [], camera: film.camera, lens: null, lens_type: 'spherical', focal_mm: null,
    aperture: null, shutter: null, iso: null, fps: null, filters: null, film_stock: film.film_stock, aspect_ratio: film.aspect_ratio,
    frame_size: null, shot_type: null, angle: null, composition: null, movement: null, people: null, light_quality: null,
    light_key: null, light_direction: null, light_source: null, colour_tone: null, lighting_notes: null, int_ext: null,
    time_of_day: null, location_type: null, location: null, created_at: `2026-12-0${1 + (i % 6)}T${String(8 + (i % 12)).padStart(2, '0')}:00:00Z`,
    ...extra, film: ref(film),
  } as Shot;
});
