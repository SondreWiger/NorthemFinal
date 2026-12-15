// Room plan model. Everything is in centimetres on a flat plane (x right,
// y down, like the screen). The 3D view lifts y into depth and adds height.

export type Pt = { x: number; y: number };
export type Wall = { id: string; a: Pt; b: Pt; t: number; h: number };
export type OpeningKind = 'door' | 'window';
// `at` is the distance from the wall's start (a) to the opening's centre, so an
// opening rides along when its wall moves or stretches.
export type Opening = { id: string; wall: string; kind: OpeningKind; at: number; w: number; h: number; sill: number; flip: boolean; hinge: boolean };
// z is the height of the item's underside above the floor (a TV on a wall, a printer on a desk).
export type Item = { id: string; kind: string; name: string; x: number; y: number; w: number; d: number; h: number; rot: number; color: string; z?: number; locked?: boolean };
export type Room = { id: string; name: string; pts: Pt[] };
export type Plan = { version: 1; name: string; walls: Wall[]; openings: Opening[]; items: Item[]; rooms: Room[] };

export type Sel = { type: 'wall' | 'opening' | 'item' | 'room'; id: string } | null;

export const WALL_T = 12;
export const WALL_H = 250;

export const uid = () => Math.random().toString(36).slice(2, 10);

export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
export const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
export const len = (a: Pt) => Math.hypot(a.x, a.y);
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const same = (a: Pt, b: Pt) => dist(a, b) < 0.5;
export const wallLen = (w: Wall) => dist(w.a, w.b);
export const dir = (w: Wall): Pt => { const l = wallLen(w) || 1; return { x: (w.b.x - w.a.x) / l, y: (w.b.y - w.a.y) / l }; };
export const normal = (w: Wall): Pt => { const d = dir(w); return { x: -d.y, y: d.x }; };
export const along = (w: Wall, at: number): Pt => add(w.a, mul(dir(w), at));

// Closest point on a wall's centre line: distance and position along it.
export function project(w: Wall, p: Pt) {
  const L = wallLen(w);
  const d = dir(w);
  const t = Math.max(0, Math.min(L, (p.x - w.a.x) * d.x + (p.y - w.a.y) * d.y));
  const q = along(w, t);
  return { at: t, d: dist(p, q), q };
}

// The four corners of a wall slab. Ends that meet another wall grow by half a
// thickness so corners close without mitre maths.
export function wallQuad(w: Wall, walls: Wall[]): Pt[] {
  const d = dir(w), n = normal(w), h = w.t / 2;
  const joined = (p: Pt) => walls.some((o) => o.id !== w.id && (same(o.a, p) || same(o.b, p)));
  const a = joined(w.a) ? sub(w.a, mul(d, h)) : w.a;
  const b = joined(w.b) ? add(w.b, mul(d, h)) : w.b;
  return [add(a, mul(n, h)), add(b, mul(n, h)), sub(b, mul(n, h)), sub(a, mul(n, h))];
}

export function polyArea(pts: Pt[]) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i]!, q = pts[(i + 1) % pts.length]!; s += p.x * q.y - q.x * p.y; }
  return Math.abs(s) / 2;
}
export function centroid(pts: Pt[]): Pt {
  const n = pts.length || 1;
  return { x: pts.reduce((s, p) => s + p.x, 0) / n, y: pts.reduce((s, p) => s + p.y, 0) / n };
}

export function bounds(plan: Plan) {
  const ps: Pt[] = [...plan.walls.flatMap((w) => [w.a, w.b]), ...plan.rooms.flatMap((r) => r.pts), ...plan.items.map((i) => ({ x: i.x, y: i.y }))];
  if (!ps.length) return { x0: -300, y0: -200, x1: 300, y1: 200 };
  return { x0: Math.min(...ps.map((p) => p.x)), y0: Math.min(...ps.map((p) => p.y)), x1: Math.max(...ps.map((p) => p.x)), y1: Math.max(...ps.map((p) => p.y)) };
}

// Keep an opening inside its wall.
export function clampAt(w: Wall, width: number, at: number) {
  const L = wallLen(w), half = width / 2 + 4;
  return L < width + 8 ? L / 2 : Math.max(half, Math.min(L - half, at));
}

export const fmtM = (cm: number) => `${(cm / 100).toFixed(2)} m`;
export const fmtArea = (cm2: number) => `${(cm2 / 10000).toFixed(1)} m²`;

// Four walls and a floor from two opposite corners.
export function rectRoom(p: Pt, q: Pt, name: string): { walls: Wall[]; room: Room } {
  const x0 = Math.min(p.x, q.x), x1 = Math.max(p.x, q.x), y0 = Math.min(p.y, q.y), y1 = Math.max(p.y, q.y);
  const c = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  return {
    walls: c.map((a, i) => ({ id: uid(), a, b: c[(i + 1) % 4]!, t: WALL_T, h: WALL_H })),
    room: { id: uid(), name, pts: c },
  };
}

// Moves every wall end and room corner sitting on `from` to `to`.
export function moveVertex(plan: Plan, from: Pt, to: Pt): Plan {
  const mv = (p: Pt) => (same(p, from) ? { ...to } : p);
  return {
    ...plan,
    walls: plan.walls.map((w) => ({ ...w, a: mv(w.a), b: mv(w.b) })),
    rooms: plan.rooms.map((r) => ({ ...r, pts: r.pts.map(mv) })),
  };
}

export function emptyPlan(): Plan {
  return { version: 1, name: 'Untitled plan', walls: [], openings: [], items: [], rooms: [] };
}

export function parsePlan(raw: unknown): Plan | null {
  const p = raw as Partial<Plan> | null;
  if (!p || p.version !== 1 || !Array.isArray(p.walls) || !Array.isArray(p.items)) return null;
  return { version: 1, name: String(p.name ?? 'Untitled plan'), walls: p.walls, openings: p.openings ?? [], items: p.items, rooms: p.rooms ?? [] };
}

export function inside(p: Pt, pts: Pt[]) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]!, b = pts[j]!;
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

// Distance from `o` along unit vector `v` to the first wall face it hits.
export function rayToWall(o: Pt, v: Pt, walls: Wall[]) {
  let best = Infinity;
  for (const w of walls) {
    const q = wallQuad(w, walls);
    for (let i = 0; i < 4; i++) {
      const p1 = q[i]!, p2 = q[(i + 1) % 4]!;
      const e = sub(p2, p1), den = v.x * e.y - v.y * e.x;
      if (Math.abs(den) < 1e-9) continue;
      const f = sub(p1, o);
      const t = (f.x * e.y - f.y * e.x) / den, u = (f.x * v.y - f.y * v.x) / den;
      if (t > 0.01 && u >= 0 && u <= 1) best = Math.min(best, t);
    }
  }
  return best;
}

export const rotate = (p: Pt, deg: number): Pt => {
  const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
};
