import { type Item, type Plan, uid, rectRoom, WALL_T, WALL_H } from './model';

// Real-world default sizes in cm (width × depth × height). Front faces +y.
// `shape` picks the plan symbol and the 3D build; `n` is seats, doors, drawers
// or cells; `z` is the default height above the floor (wall units, screens on
// desks); `tags` are extra search words, e.g. the flat-pack series a size matches.
export type Shape =
  | 'box' | 'sofa' | 'sofaL' | 'bed' | 'bunk' | 'loft' | 'crib' | 'table' | 'roundtable' | 'desk' | 'cornerdesk'
  | 'chair' | 'officechair' | 'stool' | 'bench' | 'storage' | 'cubeshelf' | 'shelf' | 'wardrobe'
  | 'counter' | 'sink' | 'stove' | 'fridge' | 'washer' | 'toilet' | 'basin' | 'shower' | 'bath'
  | 'rug' | 'roundrug' | 'plant' | 'lamp' | 'stand' | 'screen' | 'tower' | 'printer' | 'printer3d' | 'printer3dE'
  | 'rack' | 'speaker' | 'tripod' | 'backdrop' | 'piano';
export type CatalogEntry = { kind: string; name: string; group: string; w: number; d: number; h: number; color: string; shape: Shape; n?: number; z?: number; tags?: string };

const C = {
  fabric: '#7d7a74', fabric2: '#8c867c', oak: '#a58a6a', walnut: '#6e5644', white: '#e9e8e6', birch: '#d8d3ca',
  black: '#2c2c2e', graphite: '#3b3a38', ceramic: '#f2f1ee', steel: '#a9adb0', green: '#4f6b4a', linen: '#e4e0d8',
  blue: '#6b7f8c', rust: '#b5654a', screen: '#1c1d1f',
};

type Row = [kind: string, name: string, w: number, d: number, h: number, color: string, shape: Shape, extra?: Partial<CatalogEntry>];
const group = (g: string, rows: Row[]): CatalogEntry[] => rows.map(([kind, name, w, d, h, color, shape, extra]) => ({ kind, name, group: g, w, d, h, color, shape, ...extra }));

export const CATALOG: CatalogEntry[] = [
  ...group('Seating', [
    ['sofa', 'Sofa, 3 seats', 220, 92, 82, C.fabric, 'sofa', { n: 3 }],
    ['sofa2', 'Sofa, 2 seats', 165, 88, 82, C.fabric, 'sofa', { n: 2 }],
    ['sofa4', 'Sofa, 4 seats', 262, 95, 82, C.fabric, 'sofa', { n: 4 }],
    ['sofaL', 'Corner sofa', 280, 180, 82, C.fabric, 'sofaL', { n: 3, tags: 'l-shaped chaise sectional' }],
    ['sofabed', 'Sofa bed', 200, 95, 85, C.fabric2, 'sofa', { n: 3, tags: 'futon sleeper' }],
    ['armchair', 'Armchair', 85, 85, 84, C.fabric2, 'sofa', { n: 1 }],
    ['wingchair', 'Wing chair', 80, 88, 105, C.rust, 'sofa', { n: 1 }],
    ['rocker', 'Rocking chair', 66, 92, 98, C.oak, 'chair', { tags: 'poang' }],
    ['pouf', 'Pouf', 50, 50, 40, C.fabric2, 'stool'],
    ['beanbag', 'Bean bag', 85, 85, 70, C.graphite, 'stool'],
    ['footstool', 'Footstool', 60, 45, 40, C.fabric, 'box'],
    ['bench', 'Bench', 120, 38, 45, C.oak, 'bench'],
  ]),
  ...group('Tables', [
    ['coffee', 'Coffee table', 110, 60, 42, C.oak, 'table'],
    ['coffeeR', 'Round coffee table', 80, 80, 45, C.oak, 'roundtable'],
    ['side', 'Side table', 55, 55, 45, C.white, 'table', { tags: 'lack' }],
    ['dining4', 'Dining table, 4 seats', 120, 75, 75, C.oak, 'table'],
    ['dining', 'Dining table, 6 seats', 180, 90, 75, C.oak, 'table'],
    ['dining8', 'Dining table, 8 seats', 240, 100, 75, C.walnut, 'table'],
    ['extend', 'Extendable table', 150, 90, 75, C.birch, 'table', { tags: 'extending drop-leaf' }],
    ['round', 'Round table', 110, 110, 75, C.oak, 'roundtable'],
    ['bartable', 'Bar table', 120, 60, 105, C.graphite, 'table'],
    ['consoletable', 'Console table', 120, 35, 80, C.walnut, 'table'],
    ['chair', 'Chair', 46, 52, 88, C.graphite, 'chair'],
    ['armdining', 'Dining armchair', 56, 55, 80, C.fabric2, 'chair'],
    ['barstool', 'Bar stool', 40, 40, 75, C.black, 'stool'],
    ['stool', 'Stool', 35, 35, 45, C.birch, 'stool', { tags: 'frosta' }],
  ]),
  ...group('Bedroom', [
    ['bed180', 'King bed, 180', 180, 210, 50, C.linen, 'bed'],
    ['bed', 'Double bed, 160', 160, 205, 50, C.linen, 'bed'],
    ['bed140', 'Double bed, 140', 140, 200, 50, C.linen, 'bed'],
    ['bed120', 'Bed, 120', 120, 200, 50, C.linen, 'bed'],
    ['bed90', 'Single bed', 90, 205, 50, C.linen, 'bed'],
    ['bunk', 'Bunk bed', 97, 207, 160, C.birch, 'bunk'],
    ['loft', 'Loft bed', 97, 207, 182, C.white, 'loft', { tags: 'high bed' }],
    ['crib', 'Cot', 66, 124, 90, C.white, 'crib', { tags: 'baby crib' }],
    ['nightstand', 'Nightstand', 45, 40, 50, C.oak, 'storage', { n: 1 }],
    ['dresser6', 'Chest of drawers, 6', 160, 48, 78, C.white, 'storage', { n: 2, tags: 'malm hemnes dresser' }],
    ['dresser3', 'Chest of drawers, 3', 80, 48, 78, C.white, 'storage', { n: 1, tags: 'malm dresser' }],
    ['wardrobe', 'Wardrobe, 150', 150, 60, 210, C.birch, 'wardrobe', { n: 2 }],
    ['wardrobe100', 'Wardrobe, 100', 100, 58, 236, C.white, 'wardrobe', { n: 2, tags: 'pax' }],
    ['wardrobe200', 'Wardrobe, 200', 200, 58, 236, C.white, 'wardrobe', { n: 4, tags: 'pax' }],
    ['vanity', 'Dressing table', 100, 45, 75, C.white, 'desk'],
    ['mirror', 'Floor mirror', 50, 5, 160, C.steel, 'box'],
  ]),
  ...group('Storage', [
    ['shelf', 'Bookcase', 80, 28, 202, C.birch, 'shelf', { tags: 'billy bookshelf' }],
    ['shelfN', 'Bookcase, narrow', 40, 28, 202, C.birch, 'shelf', { tags: 'billy bookshelf' }],
    ['cube2x2', 'Cube shelf 2×2', 77, 39, 77, C.white, 'cubeshelf', { n: 2, tags: 'kallax' }],
    ['cube1x4', 'Cube shelf 1×4', 42, 39, 147, C.white, 'cubeshelf', { n: 1, tags: 'kallax' }],
    ['cube2x4', 'Cube shelf 2×4', 77, 39, 147, C.white, 'cubeshelf', { n: 2, tags: 'kallax' }],
    ['cube4x4', 'Cube shelf 4×4', 147, 39, 147, C.white, 'cubeshelf', { n: 4, tags: 'kallax' }],
    ['tvbench', 'TV bench', 180, 42, 48, C.graphite, 'storage', { n: 3, tags: 'besta' }],
    ['tvbenchL', 'TV bench, low and long', 240, 42, 38, C.graphite, 'storage', { n: 4, tags: 'besta' }],
    ['sideboard', 'Sideboard', 180, 45, 80, C.walnut, 'storage', { n: 3, tags: 'buffet credenza' }],
    ['glasscab', 'Glass-door cabinet', 80, 40, 190, C.white, 'storage', { n: 1, tags: 'vitrine display' }],
    ['shoecab', 'Shoe cabinet', 80, 24, 100, C.white, 'storage', { n: 2, tags: 'hemnes' }],
    ['wallshelf', 'Wall shelf', 80, 20, 3, C.oak, 'box', { z: 140, tags: 'floating' }],
    ['pine', 'Pine shelving unit', 89, 30, 179, C.oak, 'shelf', { tags: 'ivar' }],
    ['metalshelf', 'Metal shelving', 90, 45, 180, C.steel, 'shelf', { tags: 'garage storage' }],
    ['cart', 'Utility cart', 45, 35, 78, C.black, 'storage', { n: 1, tags: 'raskog trolley' }],
    ['coatstand', 'Coat stand', 45, 45, 178, C.black, 'stand'],
  ]),
  ...group('Kitchen', [
    ['counter40', 'Base cabinet, 40', 40, 62, 90, C.birch, 'counter'],
    ['counter', 'Base cabinet, 60', 60, 62, 90, C.birch, 'counter'],
    ['counter80', 'Base cabinet, 80', 80, 62, 90, C.birch, 'counter'],
    ['sink', 'Sink cabinet', 80, 62, 90, C.birch, 'sink'],
    ['stove', 'Stove', 60, 62, 90, C.black, 'stove'],
    ['dishwasher', 'Dishwasher', 60, 62, 90, C.steel, 'counter'],
    ['fridge', 'Fridge', 60, 66, 186, C.white, 'fridge'],
    ['fridgeXL', 'Side-by-side fridge', 91, 72, 178, C.steel, 'fridge', { tags: 'american' }],
    ['tallcab', 'Tall cabinet with oven', 60, 62, 220, C.birch, 'storage', { n: 1 }],
    ['wallcab', 'Wall cabinet, 60', 60, 37, 80, C.birch, 'storage', { n: 1, z: 145, tags: 'upper' }],
    ['wallcab80', 'Wall cabinet, 80', 80, 37, 80, C.birch, 'storage', { n: 2, z: 145, tags: 'upper' }],
    ['hood', 'Extractor hood', 60, 50, 40, C.steel, 'box', { z: 155 }],
    ['island', 'Kitchen island', 180, 90, 90, C.white, 'counter'],
    ['microwave', 'Microwave', 50, 40, 30, C.black, 'box', { z: 90 }],
  ]),
  ...group('Bath & laundry', [
    ['toilet', 'Toilet', 38, 68, 78, C.ceramic, 'toilet'],
    ['basin', 'Washbasin', 60, 46, 85, C.ceramic, 'basin'],
    ['vanityunit', 'Washbasin cabinet', 80, 48, 85, C.white, 'basin'],
    ['shower', 'Shower, 90', 90, 90, 200, '#cfd6d8', 'shower'],
    ['walkin', 'Walk-in shower', 120, 90, 200, '#cfd6d8', 'shower'],
    ['bath', 'Bathtub', 170, 75, 56, C.ceramic, 'bath'],
    ['washer', 'Washing machine', 60, 60, 85, C.white, 'washer'],
    ['dryer', 'Tumble dryer', 60, 60, 85, C.white, 'washer'],
    ['towelrad', 'Towel radiator', 50, 10, 120, C.white, 'box', { z: 20 }],
    ['bathcab', 'Mirror cabinet', 60, 15, 70, C.white, 'storage', { n: 2, z: 120 }],
    ['hamper', 'Laundry basket', 40, 40, 60, C.linen, 'stool'],
  ]),
  ...group('Office', [
    ['desk', 'Desk, 140', 140, 70, 74, C.birch, 'desk'],
    ['desk120', 'Desk, 120', 120, 60, 73, C.white, 'desk', { tags: 'linnmon alex' }],
    ['standdesk', 'Standing desk', 160, 80, 75, C.oak, 'desk', { tags: 'height adjustable sit stand bekant' }],
    ['cornerdesk', 'Corner desk', 160, 110, 75, C.white, 'cornerdesk', { tags: 'l-shaped' }],
    ['meeting', 'Meeting table', 240, 110, 75, C.oak, 'table'],
    ['officechair', 'Office chair', 62, 62, 110, C.black, 'officechair'],
    ['gamingchair', 'Gaming chair', 70, 70, 130, C.black, 'officechair'],
    ['drawers', 'Drawer unit', 41, 50, 58, C.white, 'storage', { n: 1, tags: 'pedestal' }],
    ['drawersTall', 'Drawer unit, tall', 36, 58, 116, C.white, 'storage', { n: 1, tags: 'alex' }],
    ['filing', 'Filing cabinet', 47, 62, 132, C.graphite, 'storage', { n: 1 }],
    ['whiteboard', 'Whiteboard', 120, 4, 90, C.white, 'box', { z: 90 }],
  ]),
  ...group('Tech', [
    ['pc', 'PC tower', 23, 48, 50, C.black, 'tower', { tags: 'computer desktop gaming' }],
    ['minipc', 'Mini PC', 13, 13, 5, C.graphite, 'box', { z: 74, tags: 'computer mac mini' }],
    ['laptop', 'Laptop', 32, 22, 2, C.steel, 'box', { z: 74, tags: 'computer macbook' }],
    ['mon24', 'Monitor 24"', 54, 20, 42, C.screen, 'screen', { z: 74, tags: 'display screen' }],
    ['mon27', 'Monitor 27"', 61, 20, 52, C.screen, 'screen', { z: 74, tags: 'display screen' }],
    ['mon34', 'Ultrawide monitor 34"', 81, 24, 50, C.screen, 'screen', { z: 74, tags: 'display screen curved' }],
    ['tv43', 'TV 43"', 97, 22, 62, C.screen, 'screen', { z: 48, tags: 'television' }],
    ['tv55', 'TV 55"', 123, 25, 77, C.screen, 'screen', { z: 48, tags: 'television' }],
    ['tv65', 'TV 65"', 145, 28, 88, C.screen, 'screen', { z: 48, tags: 'television' }],
    ['tv75', 'TV 75"', 168, 32, 100, C.screen, 'screen', { z: 48, tags: 'television' }],
    ['tv85', 'TV 85"', 191, 38, 113, C.screen, 'screen', { z: 38, tags: 'television' }],
    ['tvwall', 'TV 65" on the wall', 145, 6, 84, C.screen, 'screen', { z: 95, tags: 'television mounted' }],
    ['soundbar', 'Soundbar', 90, 10, 6, C.black, 'box', { z: 48 }],
    ['bookspeaker', 'Bookshelf speaker', 18, 25, 30, C.black, 'speaker'],
    ['floorspeaker', 'Floor speaker', 22, 30, 100, C.black, 'speaker'],
    ['sub', 'Subwoofer', 35, 38, 38, C.black, 'speaker'],
    ['console', 'Game console', 30, 26, 8, C.black, 'box', { z: 48, tags: 'playstation xbox' }],
    ['projector', 'Projector', 32, 25, 12, C.white, 'box', { z: 210 }],
    ['projscreen', 'Projector screen 100"', 230, 8, 135, C.white, 'screen', { z: 85 }],
    ['printer', 'Inkjet printer', 45, 38, 20, C.black, 'printer'],
    ['laserprinter', 'Laser printer, multifunction', 50, 48, 50, C.white, 'printer', { tags: 'copier scanner' }],
    ['plotter', 'Large-format printer', 130, 70, 110, C.graphite, 'printer', { tags: 'plotter poster' }],
    ['rack42', 'Server rack, 42U', 60, 100, 200, C.black, 'rack'],
    ['rack12', 'Network cabinet, 12U', 60, 60, 64, C.black, 'rack', { tags: 'wall rack' }],
    ['nas', 'NAS', 22, 23, 17, C.black, 'box', { tags: 'storage server' }],
    ['router', 'Router', 25, 15, 4, C.white, 'box', { z: 74, tags: 'wifi' }],
    ['ups', 'UPS', 15, 40, 23, C.black, 'box', { tags: 'battery backup' }],
  ]),
  ...group('3D printing & making', [
    ['p3dBed', 'Bed-slinger 3D printer', 50, 55, 50, C.black, 'printer3d', { tags: 'fdm prusa ender' }],
    ['p3dCore', 'Enclosed 3D printer', 39, 39, 46, C.graphite, 'printer3dE', { tags: 'fdm corexy bambu' }],
    ['p3dOpen', 'CoreXY 3D printer', 40, 40, 48, C.black, 'printer3d', { tags: 'fdm voron' }],
    ['p3dBig', 'Large 3D printer', 65, 70, 85, C.black, 'printer3dE', { tags: 'fdm big format' }],
    ['resin', 'Resin 3D printer', 26, 26, 42, C.rust, 'printer3dE', { tags: 'sla msla' }],
    ['washcure', 'Wash and cure station', 25, 25, 38, C.black, 'box'],
    ['fdryer', 'Filament dryer', 35, 25, 20, C.graphite, 'box'],
    ['frack', 'Filament rack', 80, 30, 180, C.steel, 'shelf', { tags: 'spools' }],
    ['laser', 'Laser cutter', 100, 70, 40, C.white, 'printer', { tags: 'engraver' }],
    ['cnc', 'Desktop CNC', 60, 60, 50, C.steel, 'printer3d', { tags: 'mill router' }],
    ['workbench', 'Workbench', 150, 75, 90, C.oak, 'table'],
    ['pegboard', 'Pegboard', 76, 3, 56, C.white, 'box', { z: 110, tags: 'skadis wall organiser' }],
    ['toolchest', 'Tool chest', 70, 46, 100, '#9c3b30', 'storage', { n: 1 }],
  ]),
  ...group('Studio & film', [
    ['camtripod', 'Camera on tripod', 80, 80, 160, C.black, 'tripod', { tags: 'video photo' }],
    ['cstand', 'C-stand', 90, 90, 200, C.steel, 'tripod', { tags: 'grip' }],
    ['softbox', 'Softbox on stand', 90, 90, 190, C.black, 'tripod', { n: 60, tags: 'light key' }],
    ['ledpanel', 'LED panel on stand', 80, 80, 180, C.black, 'tripod', { n: 40, tags: 'light' }],
    ['backdrop', 'Backdrop stand', 280, 60, 260, C.black, 'backdrop', { tags: 'seamless paper' }],
    ['greenscreen', 'Green screen', 300, 4, 250, '#3f9a4b', 'box', { tags: 'chroma key' }],
    ['teleprompter', 'Teleprompter on tripod', 80, 80, 150, C.black, 'tripod', { n: 40 }],
    ['director', 'Director’s chair', 55, 50, 110, C.black, 'chair'],
    ['flightcase', 'Flight case', 80, 60, 70, C.graphite, 'box', { tags: 'road case' }],
    ['gearcase', 'Equipment case', 60, 40, 30, C.black, 'box', { tags: 'pelican' }],
    ['editdesk', 'Edit desk', 180, 80, 74, C.graphite, 'desk', { tags: 'grading suite' }],
  ]),
  ...group('Music', [
    ['upright', 'Upright piano', 150, 60, 125, C.black, 'piano'],
    ['grand', 'Grand piano', 150, 190, 100, C.black, 'box'],
    ['epiano', 'Digital piano', 136, 35, 80, C.black, 'piano'],
    ['drums', 'Drum kit', 160, 130, 110, C.graphite, 'roundrug', { tags: 'drumkit' }],
    ['guitar', 'Guitar on stand', 40, 40, 100, C.oak, 'stand'],
    ['studiomon', 'Studio monitor', 20, 25, 30, C.black, 'speaker', { z: 74 }],
    ['mixer', 'Mixing desk', 90, 50, 15, C.graphite, 'box', { z: 74 }],
    ['mic', 'Mic stand', 50, 50, 160, C.black, 'tripod', { n: 6 }],
  ]),
  ...group('Kids', [
    ['changing', 'Changing table', 80, 55, 95, C.white, 'storage', { n: 1 }],
    ['toystore', 'Toy storage', 99, 44, 56, C.white, 'cubeshelf', { n: 3, tags: 'trofast' }],
    ['kidstable', 'Kids table', 77, 55, 48, C.birch, 'table'],
    ['kidschair', 'Kids chair', 32, 32, 56, C.birch, 'chair'],
    ['playtent', 'Play tent', 100, 100, 120, C.linen, 'roundtable'],
  ]),
  ...group('Fitness', [
    ['treadmill', 'Treadmill', 180, 80, 140, C.black, 'box'],
    ['bike', 'Exercise bike', 100, 55, 130, C.black, 'box'],
    ['weightbench', 'Weight bench', 120, 50, 45, C.black, 'bench'],
    ['yogamat', 'Yoga mat', 180, 60, 1, C.green, 'rug'],
  ]),
  ...group('Decor', [
    ['rug', 'Rug, 200×140', 200, 140, 1, '#55524d', 'rug'],
    ['rugL', 'Rug, 300×200', 300, 200, 1, '#55524d', 'rug'],
    ['rugR', 'Round rug', 160, 160, 1, '#55524d', 'roundrug'],
    ['runner', 'Runner', 80, 250, 1, '#55524d', 'rug'],
    ['plant', 'Plant', 45, 45, 120, C.green, 'plant'],
    ['bigplant', 'Large plant', 70, 70, 180, C.green, 'plant'],
    ['smallplant', 'Small plant', 20, 20, 30, C.green, 'plant', { z: 74 }],
    ['lamp', 'Floor lamp', 36, 36, 160, C.black, 'lamp'],
    ['tablelamp', 'Table lamp', 25, 25, 45, C.white, 'lamp', { z: 50 }],
    ['pendant', 'Pendant lamp', 40, 40, 30, C.white, 'lamp', { z: 190, tags: 'ceiling light' }],
    ['radiator', 'Radiator', 100, 10, 60, C.white, 'box', { z: 15, tags: 'heater' }],
    ['fireplace', 'Fireplace', 100, 40, 100, C.graphite, 'box', { tags: 'stove wood burner' }],
    ['aquarium', 'Aquarium', 100, 40, 50, '#486a78', 'box', { z: 70 }],
  ]),
];

export const entry = (kind: string) => CATALOG.find((c) => c.kind === kind);
export const shapeOf = (kind: string): Shape => entry(kind)?.shape ?? 'box';

export function makeItem(kind: string, x: number, y: number, rot = 0): Item {
  const c = entry(kind) ?? CATALOG[0]!;
  return { id: uid(), kind: c.kind, name: c.name, x, y, w: c.w, d: c.d, h: c.h, rot, color: c.color, z: c.z ?? 0 };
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
      makeItem('tv55', 190, 22),
      makeItem('dining', 440, 120),
      makeItem('chair', 395, 62), makeItem('chair', 485, 62), makeItem('chair', 395, 178, 180), makeItem('chair', 485, 178, 180),
      makeItem('plant', 36, 380),
      makeItem('shelf', 22, 150, 270),
      makeItem('bed', 740, 115),
      makeItem('nightstand', 637, 30), makeItem('nightstand', 843, 30),
      makeItem('wardrobe', 780, 382, 180),
      makeItem('desk', 878, 250, 90),
      makeItem('mon27', 893, 250, 90),
      { ...makeItem('p3dCore', 885, 298, 90), z: 74 },
      makeItem('officechair', 808, 250, 270),
    ],
  };
}
