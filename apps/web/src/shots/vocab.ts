// The fixed vocabularies for a shot. Keys match the CHECK constraints in
// supabase/migrations/0020_shots.sql; labels are what people read.

export type Opt = readonly [key: string, label: string];

export const FRAME_SIZE: readonly Opt[] = [['ecu', 'Extreme close-up'], ['cu', 'Close-up'], ['mcu', 'Medium close-up'], ['ms', 'Medium'], ['mws', 'Medium wide'], ['ws', 'Wide'], ['ews', 'Extreme wide']];
export const SHOT_TYPE: readonly Opt[] = [['single', 'Single'], ['two_shot', 'Two-shot'], ['group', 'Group'], ['ots', 'Over the shoulder'], ['pov', 'POV'], ['insert', 'Insert'], ['establishing', 'Establishing'], ['reaction', 'Reaction'], ['clean', 'Clean (no people)']];
export const ANGLE: readonly Opt[] = [['eye', 'Eye level'], ['high', 'High'], ['low', 'Low'], ['overhead', 'Overhead'], ['ground', 'Ground level'], ['dutch', 'Dutch'], ['aerial', 'Aerial']];
export const COMPOSITION: readonly Opt[] = [['centre', 'Centred'], ['symmetrical', 'Symmetrical'], ['left', 'Left heavy'], ['right', 'Right heavy'], ['thirds', 'Rule of thirds'], ['short_side', 'Short-sided'], ['frame_in_frame', 'Frame in frame'], ['deep_focus', 'Deep focus'], ['negative_space', 'Negative space']];
export const MOVEMENT: readonly Opt[] = [['static', 'Static'], ['pan', 'Pan'], ['tilt', 'Tilt'], ['push', 'Push in'], ['pull', 'Pull out'], ['track', 'Tracking'], ['handheld', 'Handheld'], ['steadicam', 'Steadicam'], ['gimbal', 'Gimbal'], ['crane', 'Crane'], ['drone', 'Drone'], ['zoom', 'Zoom'], ['whip', 'Whip pan']];
export const LENS_TYPE: readonly Opt[] = [['spherical', 'Spherical'], ['anamorphic', 'Anamorphic'], ['vintage', 'Vintage'], ['zoom', 'Zoom'], ['macro', 'Macro'], ['probe', 'Probe'], ['tilt_shift', 'Tilt-shift']];
export const LIGHT_QUALITY: readonly Opt[] = [['hard', 'Hard'], ['soft', 'Soft'], ['mixed', 'Mixed']];
export const LIGHT_KEY: readonly Opt[] = [['high_key', 'High key'], ['low_key', 'Low key'], ['silhouette', 'Silhouette'], ['chiaroscuro', 'Chiaroscuro'], ['flat', 'Flat']];
export const LIGHT_DIRECTION: readonly Opt[] = [['front', 'Front'], ['side', 'Side'], ['back', 'Back'], ['top', 'Top'], ['under', 'Under'], ['edge', 'Edge / rim']];
export const LIGHT_SOURCE: readonly Opt[] = [['daylight', 'Daylight'], ['tungsten', 'Tungsten'], ['fluorescent', 'Fluorescent'], ['led', 'LED'], ['practical', 'Practicals'], ['fire', 'Fire / candle'], ['moonlight', 'Moonlight'], ['mixed', 'Mixed']];
export const COLOUR_TONE: readonly Opt[] = [['warm', 'Warm'], ['cool', 'Cool'], ['mixed', 'Mixed'], ['saturated', 'Saturated'], ['desaturated', 'Desaturated'], ['bw', 'Black and white'], ['neon', 'Neon']];
export const INT_EXT: readonly Opt[] = [['int', 'Interior'], ['ext', 'Exterior'], ['int_ext', 'Int / ext']];
export const TIME_OF_DAY: readonly Opt[] = [['dawn', 'Dawn'], ['day', 'Day'], ['golden', 'Golden hour'], ['dusk', 'Dusk'], ['blue', 'Blue hour'], ['night', 'Night']];
export const FILM_KIND: readonly Opt[] = [['feature', 'Feature'], ['short', 'Short'], ['series', 'Series'], ['commercial', 'Commercial'], ['music_video', 'Music video'], ['documentary', 'Documentary'], ['other', 'Other']];
export const VISIBILITY: readonly Opt[] = [['everyone', 'Everyone (public library)'], ['org', 'My company only'], ['private', 'Only me']];

/** Colour families for the swatch filter, with the swatch shown for each. */
export const HUES = [
  ['red', '#d8302f'], ['orange', '#ff5a1f'], ['yellow', '#f2c230'], ['green', '#3f9b4b'], ['teal', '#1fa7a0'],
  ['blue', '#2f6fd8'], ['purple', '#7d4bd1'], ['pink', '#e0528f'], ['neutral', '#9a8f80'], ['mono', '#7a7a7a'],
] as const;
export type Hue = (typeof HUES)[number][0];

export const ASPECTS = ['1.33', '1.66', '1.78', '1.85', '2.00', '2.39', '2.76'];

/** The enumerated filters, in the order the rail shows them. */
export const FACETS = [
  { key: 'frame_size', label: 'Framing', opts: FRAME_SIZE },
  { key: 'shot_type', label: 'Shot type', opts: SHOT_TYPE },
  { key: 'angle', label: 'Angle', opts: ANGLE },
  { key: 'composition', label: 'Composition', opts: COMPOSITION },
  { key: 'movement', label: 'Movement', opts: MOVEMENT },
  { key: 'lens_type', label: 'Lens type', opts: LENS_TYPE },
  { key: 'light_key', label: 'Lighting', opts: LIGHT_KEY },
  { key: 'light_quality', label: 'Light quality', opts: LIGHT_QUALITY },
  { key: 'light_direction', label: 'Light direction', opts: LIGHT_DIRECTION },
  { key: 'light_source', label: 'Light source', opts: LIGHT_SOURCE },
  { key: 'colour_tone', label: 'Colour', opts: COLOUR_TONE },
  { key: 'int_ext', label: 'Int / ext', opts: INT_EXT },
  { key: 'time_of_day', label: 'Time of day', opts: TIME_OF_DAY },
] as const;
export type FacetKey = (typeof FACETS)[number]['key'];

export function label(opts: readonly Opt[], key: string | null | undefined): string | null {
  if (!key) return null;
  return opts.find(([k]) => k === key)?.[1] ?? key;
}

/** Common focal-length bands, for quick filtering. */
export const FOCAL_BANDS = [
  ['ultra', 'Under 18 mm', 0, 17.9], ['wide', '18–28 mm', 18, 28.9], ['normal', '29–50 mm', 29, 50.9],
  ['short_tele', '51–100 mm', 51, 100.9], ['tele', 'Over 100 mm', 101, 3000],
] as const;
