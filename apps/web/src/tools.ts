import { env } from '@northem/core/env';

/** The tools Northem builds and runs. One list, used by every site, the footer and /pro. */
export interface Tool { slug: string; name: string; line: string; url: string | null; house: 'dev' | 'prod'; pro?: boolean }

export const TOOLS: Tool[] = [
  { slug: 'screenplay-studio', name: 'Screenplay Studio', line: 'Write, break down, schedule and shoot.', url: 'https://screenplaystudio.fun', house: 'dev', pro: true },
  { slug: 'casting', name: 'Casting', line: 'Roles, self-tapes and auditions for our films.', url: env.castingUrl, house: 'prod', pro: true },
  { slug: 'cinderra', name: 'Cinderra', line: 'An endless board for mood, story and plans.', url: 'https://cinderra.fun', house: 'dev', pro: true },
  { slug: 'graphite', name: 'Graphite', line: 'Linked notes, wiki and databases.', url: 'https://graphite.cinderra.fun', house: 'dev' },
  { slug: 'philia', name: 'Philia', line: 'Chat and intranet for crews and companies.', url: 'https://philia.app', house: 'dev' },
  { slug: 'room', name: 'Room', line: 'Plan a room to scale, furnish it and see it in 3D.', url: 'https://room.northem.group', house: 'dev' },
  { slug: 'micron', name: 'Micron', line: 'Parametric CAD for 3D printing, on the Mac.', url: null, house: 'dev' },
];
