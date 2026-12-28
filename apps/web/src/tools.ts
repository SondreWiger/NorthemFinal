import { env } from '@northem/core/env';
import { FJORD_LINE, FJORD_URL } from './fjord';

/** The tools Northem builds and runs. One list, used by every site, the footer and /pro. */
export interface Tool { slug: string; name: string; line: string; url: string | null; house: 'dev' | 'prod'; pro?: boolean }

export const TOOLS: Tool[] = [
  { slug: 'screenplay-studio', name: 'Screenplay Studio', line: 'Write, break down, schedule and shoot.', url: 'https://screenplaystudio.fun', house: 'dev', pro: true },
  { slug: 'casting', name: 'Casting', line: 'Roles, self-tapes and auditions for our films.', url: env.castingUrl, house: 'prod', pro: true },
  { slug: 'cinderra', name: 'Cinderra', line: 'An endless board for mood, story and plans.', url: 'https://cinderra.fun', house: 'dev', pro: true },
  { slug: 'stillroom', name: 'Stillroom', line: 'A free film-still library: the camera, lens and light behind each shot.', url: (process.env.NEXT_PUBLIC_STILLROOM_URL ?? 'https://sd.northem.group').replace(/\/$/, ''), house: 'dev' },
  { slug: 'graphite', name: 'Graphite', line: 'Linked notes, wiki and databases.', url: 'https://graphite.cinderra.fun', house: 'dev' },
  { slug: 'fjord', name: 'Fjord', line: FJORD_LINE, url: FJORD_URL, house: 'dev' },
  { slug: 'philia', name: 'Philia', line: 'Chat and intranet for crews and companies.', url: null, house: 'dev' },  // philia.app is not Philia's site (parked domain); no public URL yet
  // "soon" until room.northem.group answers; then set NEXT_PUBLIC_ROOM_URL.
  { slug: 'room', name: 'Room', line: 'Plan a room to scale, furnish it and see it in 3D.', url: process.env.NEXT_PUBLIC_ROOM_URL || null, house: 'dev' },
  { slug: 'micron', name: 'Micron', line: 'Parametric CAD for 3D printing, on the Mac.', url: null, house: 'dev' },
];
