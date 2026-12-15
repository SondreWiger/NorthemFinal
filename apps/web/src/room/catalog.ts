import { type Item, type Plan, uid, rectRoom, WALL_T, WALL_H } from './model';

// Real-world default sizes in cm (width × depth × height). Front faces +y.
export type CatalogEntry = { kind: string; name: string; group: string; w: number; d: number; h: number; color: string };

export const CATALOG: CatalogEntry[] = [
  { kind: 'sofa', name: 'Sofa, 3 seats', group: 'Living', w: 220, d: 92, h: 82, color: '#7d7a74' },
  { kind: 'sofa2', name: 'Sofa, 2 seats', group: 'Living', w: 165, d: 88, h: 82, color: '#7d7a74' },
  { kind: 'armchair', name: 'Armchair', group: 'Living', w: 85, d: 85, h: 84, color: '#8c867c' },
  { kind: 'coffee', name: 'Coffee table', group: 'Living', w: 110, d: 60, h: 42, color: '#a58a6a' },
  { kind: 'tvbench', name: 'TV bench', group: 'Living', w: 180, d: 42, h: 48, color: '#3b3a38' },
  { kind: 'shelf', name: 'Bookshelf', group: 'Living', w: 80, d: 30, h: 200, color: '#d8d3ca' },
  { kind: 'dining', name: 'Dining table', group: 'Dining', w: 180, d: 90, h: 75, color: '#a58a6a' },
  { kind: 'round', name: 'Round table', group: 'Dining', w: 110, d: 110, h: 75, color: '#a58a6a' },
  { kind: 'chair', name: 'Chair', group: 'Dining', w: 46, d: 52, h: 88, color: '#3b3a38' },
  { kind: 'bed', name: 'Double bed', group: 'Bedroom', w: 160, d: 205, h: 50, color: '#e4e0d8' },
  { kind: 'bed90', name: 'Single bed', group: 'Bedroom', w: 90, d: 205, h: 50, color: '#e4e0d8' },
  { kind: 'nightstand', name: 'Nightstand', group: 'Bedroom', w: 45, d: 40, h: 50, color: '#a58a6a' },
  { kind: 'wardrobe', name: 'Wardrobe', group: 'Bedroom', w: 150, d: 60, h: 210, color: '#d8d3ca' },
  { kind: 'desk', name: 'Desk', group: 'Work', w: 140, d: 70, h: 74, color: '#d8d3ca' },
  { kind: 'officechair', name: 'Office chair', group: 'Work', w: 62, d: 62, h: 110, color: '#2c2c2e' },
  { kind: 'counter', name: 'Counter, 60', group: 'Kitchen', w: 60, d: 62, h: 90, color: '#d8d3ca' },
  { kind: 'sink', name: 'Sink unit', group: 'Kitchen', w: 80, d: 62, h: 90, color: '#d8d3ca' },
  { kind: 'stove', name: 'Stove', group: 'Kitchen', w: 60, d: 62, h: 90, color: '#2c2c2e' },
  { kind: 'fridge', name: 'Fridge', group: 'Kitchen', w: 60, d: 66, h: 186, color: '#e9e8e6' },
  { kind: 'toilet', name: 'Toilet', group: 'Bath', w: 38, d: 68, h: 78, color: '#f2f1ee' },
  { kind: 'basin', name: 'Washbasin', group: 'Bath', w: 60, d: 46, h: 85, color: '#f2f1ee' },
  { kind: 'shower', name: 'Shower', group: 'Bath', w: 90, d: 90, h: 200, color: '#cfd6d8' },
  { kind: 'bath', name: 'Bathtub', group: 'Bath', w: 170, d: 75, h: 56, color: '#f2f1ee' },
  { kind: 'rug', name: 'Rug', group: 'Decor', w: 200, d: 140, h: 1, color: '#55524d' },
  { kind: 'plant', name: 'Plant', group: 'Decor', w: 45, d: 45, h: 120, color: '#4f6b4a' },
  { kind: 'lamp', name: 'Floor lamp', group: 'Decor', w: 36, d: 36, h: 160, color: '#2c2c2e' },
];

export const entry = (kind: string) => CATALOG.find((c) => c.kind === kind);

export function makeItem(kind: string, x: number, y: number, rot = 0): Item {
  const c = entry(kind) ?? CATALOG[0]!;
  return { id: uid(), kind: c.kind, name: c.name, x, y, w: c.w, d: c.d, h: c.h, rot, color: c.color };
}

// A small two-room flat, so the first visit shows what the tool does.
export function samplePlan(): Plan {
  const living = rectRoom({ x: 0, y: 0 }, { x: 560, y: 420 }, 'Living room');
  const bed = rectRoom({ x: 560, y: 0 }, { x: 920, y: 420 }, 'Bedroom');
  // The shared wall would be doubled; keep only the living room's copy.
  const bedWalls = bed.walls.filter((w) => !(w.a.x === 560 && w.b.x === 560));
  const walls = [...living.walls, ...bedWalls];
  const find = (x0: number, y0: number, x1: number, y1: number) => walls.find((w) => w.a.x === x0 && w.a.y === y0 && w.b.x === x1 && w.b.y === y1)!;
  const south = find(560, 420, 0, 420), north = find(0, 0, 560, 0), shared = find(560, 0, 560, 420), bedN = find(560, 0, 920, 0), bedE = find(920, 0, 920, 420);
  return {
    version: 1,
    name: 'Sample flat',
    walls: walls.map((w) => ({ ...w, t: WALL_T, h: WALL_H })),
    rooms: [living.room, bed.room],
    openings: [
      { id: uid(), wall: south.id, kind: 'door', at: 70, w: 90, h: 210, sill: 0, flip: false, hinge: false },
      { id: uid(), wall: shared.id, kind: 'door', at: 330, w: 80, h: 210, sill: 0, flip: true, hinge: true },
      { id: uid(), wall: north.id, kind: 'window', at: 160, w: 140, h: 140, sill: 80, flip: false, hinge: false },
      { id: uid(), wall: north.id, kind: 'window', at: 400, w: 140, h: 140, sill: 80, flip: false, hinge: false },
      { id: uid(), wall: bedN.id, kind: 'window', at: 180, w: 120, h: 140, sill: 80, flip: false, hinge: false },
      { id: uid(), wall: bedE.id, kind: 'window', at: 130, w: 100, h: 140, sill: 80, flip: false, hinge: false },
    ],
    items: [
      makeItem('rug', 190, 250),
      makeItem('sofa', 190, 362, 180),
      makeItem('coffee', 190, 250),
      makeItem('armchair', 340, 245, 90),
      makeItem('tvbench', 190, 28),
      makeItem('dining', 440, 120),
      makeItem('chair', 395, 62), makeItem('chair', 485, 62), makeItem('chair', 395, 178, 180), makeItem('chair', 485, 178, 180),
      makeItem('plant', 36, 380),
      makeItem('shelf', 22, 150, 270),
      makeItem('bed', 740, 115),
      makeItem('nightstand', 637, 30), makeItem('nightstand', 843, 30),
      makeItem('wardrobe', 780, 382, 180),
      makeItem('desk', 878, 250, 90),
      makeItem('officechair', 808, 250, 270),
    ],
  };
}
