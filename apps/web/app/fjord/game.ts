// A tiny rowing game, seen from above, for the overlay to lie on top of. It
// rows by itself until someone takes over, and only runs while it is on screen.
export interface Game { seen(on: boolean): void; play(on: boolean): void; end(): void }
interface Floe { x: number; y: number; r: number; pts: number[]; turn: number }
interface Fish { x: number; y: number; t: number }

const WATER = '#2b3a3c', DEEP = '#263437', ROCK = '#4b4a40', EDGE = '#77725f', ICE = '#dfe7e6', SHADE = '#a9bcbf';

export function startGame(c: HTMLCanvasElement, score: (n: number) => void): Game {
  const g = c.getContext('2d')!;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0, h = 0, k = 1, frame = 0, last = 0, on = false, mine = false, way = 0;
  let x = 0, aim = 0, tilt = 0, bump = 0, fishes = 0, next = 0;
  let floes: Floe[] = [], fish: Fish[] = [];
  const keys = new Set<string>();

  const size = () => {
    const nw = c.clientWidth, nh = c.clientHeight;
    if (!nw || (nw === w && nh === h)) return;
    if (w) { x *= nw / w; aim *= nw / w; for (const f of [...floes, ...fish]) f.x *= nw / w; } else { x = aim = nw / 2; }
    w = nw; h = nh; k = Math.min(devicePixelRatio || 1, 2);
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    paint();
  };
  // How far the shore reaches in, at a place along the fjord.
  const shore = (y: number, side: number) => {
    const s = y / 90 + side * 40;
    return Math.min(w * .13, 150) * (.75 + .3 * Math.sin(s) + .2 * Math.sin(s * 2.3 + 1) + .1 * Math.sin(s * 5.1));
  };
  // Higher up while the overlay is open, so the volumes don't cover it.
  let place = .5;
  const boatY = () => h * place;
  const add = (y: number) => {
    const l = shore(way - y, 0) + 40, r = w - shore(way - y, 1) - 40, at = l + Math.random() * (r - l);
    if (Math.random() < .4) fish.push({ x: at, y, t: Math.random() * 6 });
    else { const n = 7; floes.push({ x: at, y, r: 16 + Math.random() * Math.min(26, w / 28), pts: Array.from({ length: n }, () => .75 + Math.random() * .35), turn: Math.random() * 6 }); }
  };

  const step = (dt: number) => {
    const speed = mine ? 150 : 95;
    way += speed * dt;
    place += ((mine ? .72 : .5) - place) * Math.min(1, dt * 2.5);
    for (const f of floes) { f.y += speed * dt; f.turn += dt * .12; }
    for (const f of fish) { f.y += speed * dt * .92; f.t += dt; }
    if (way > next) { add(-50); next = way + (mine ? 105 : 130) * Math.max(.7, 800 / w) * (.7 + Math.random() * .6); }
    const by = boatY();
    if (!mine) {
      // Nobody at the oars: go round the closest ice.
      const near = floes.filter((f) => f.y < by && f.y > by - 230 && Math.abs(f.x - x) < f.r + 46).sort((a, b) => b.y - a.y)[0];
      const bite = fish.filter((f) => f.y < by && f.y > by - 200).sort((a, b) => b.y - a.y)[0];
      if (near) aim = near.x + (near.x > x ? -1 : 1) * (near.r + 60); else if (bite) aim = bite.x;
    } else { if (keys.has('ArrowLeft')) aim = x - 70; if (keys.has('ArrowRight')) aim = x + 70; }
    aim = Math.max(shore(way - by, 0) + 24, Math.min(aim, w - shore(way - by, 1) - 24));
    const go = Math.max(-300, Math.min(300, (aim - x) * 4.2));
    x += go * dt;
    tilt += ((go / 300) * .5 - tilt) * Math.min(1, dt * 8);
    bump = Math.max(0, bump - dt * 1.6);
    fish = fish.filter((f) => { if (Math.hypot(f.x - x, f.y - by) < 34) { if (mine) score(++fishes); return false; } return f.y < h + 40; });
    for (const f of floes) if (Math.hypot(f.x - x, f.y - by) < f.r + 13 && bump < .3) { bump = 1; f.x += f.x > x ? 34 : -34; if (mine && fishes) score(--fishes); }
    floes = floes.filter((f) => f.y < h + 60);
  };

  const paint = () => {
    g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = WATER; g.fillRect(0, 0, w, h);
    // Ripples that drift with the water.
    g.strokeStyle = DEEP; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < 46; i++) {
      const y = ((i * 97 + way) % (h + 40)) - 20, a = (i * 211) % w, l = 26 + (i * 37) % 60;
      g.moveTo(a, y); g.quadraticCurveTo(a + l / 2, y - 7, a + l, y);
    }
    g.stroke();
    for (const side of [0, 1]) for (const [extra, color] of [[7, EDGE], [0, ROCK]] as const) {
      g.fillStyle = color;
      g.beginPath(); g.moveTo(side ? w : 0, -10);
      for (let y = -10; y <= h + 14; y += 12) { const s = shore(way - y, side) + extra; g.lineTo(side ? w - s : s, y); }
      g.lineTo(side ? w : 0, h + 14); g.fill();
    }
    for (const f of fish) {
      g.save(); g.translate(f.x, f.y); g.rotate(Math.sin(f.t * 4) * .25);
      g.fillStyle = '#e3c15f';
      g.beginPath(); g.ellipse(0, 0, 13, 5.5, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(-10, 0); g.lineTo(-20, -7); g.lineTo(-20, 7); g.fill();
      g.restore();
    }
    for (const f of floes) for (const [dy, color] of [[7, SHADE], [0, ICE]] as const) {
      g.fillStyle = color; g.beginPath();
      f.pts.forEach((p, i) => { const a = f.turn + (i / f.pts.length) * Math.PI * 2; g.lineTo(f.x + Math.cos(a) * f.r * p, f.y + dy + Math.sin(a) * f.r * p * .82); });
      g.fill();
    }
    const by = boatY(), oar = Math.sin(way / 26) * .55;
    g.save(); g.translate(x + Math.sin(bump * 26) * bump * 7, by); g.rotate(tilt);
    g.strokeStyle = '#5d7375'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(-10, 34); g.quadraticCurveTo(-16, 60, -30, 92); g.moveTo(10, 34); g.quadraticCurveTo(16, 60, 30, 92); g.stroke();
    g.strokeStyle = '#d9b98a'; g.lineWidth = 4;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 10, 4); g.lineTo(s * (10 + Math.cos(oar) * 32), 4 + Math.sin(oar) * 32); g.stroke(); }
    const hull = (i: number) => { g.beginPath(); g.moveTo(0, -36 + i); g.bezierCurveTo(19 - i, -16, 17 - i, 20, 11 - i, 34 - i); g.lineTo(-11 + i, 34 - i); g.bezierCurveTo(-17 + i, 20, -19 + i, -16, 0, -36 + i); g.fill(); };
    g.fillStyle = '#b5483a'; hull(0);
    g.fillStyle = '#e8d5b5'; hull(4);
    g.fillStyle = '#a98a5e'; g.fillRect(-12, -8, 24, 5); g.fillRect(-12, 14, 24, 5);
    g.fillStyle = '#e3c15f'; g.beginPath(); g.arc(0, 4, 8, 0, 7); g.fill();
    g.fillStyle = '#2b3a3c'; g.beginPath(); g.arc(0, 4, 4.5, 0, 7); g.fill();
    g.restore();
  };
  const tick = (now: number) => {
    frame = 0;
    if (!on || document.hidden) return;
    step(Math.min(.04, (now - last) / 1000)); last = now;
    paint(); wake();
  };
  // With animations off nothing moves until someone starts to play.
  const wake = () => { if (!frame && on && !document.hidden && (mine || !calm)) frame = requestAnimationFrame(tick); };
  const again = () => { last = performance.now(); wake(); };

  const steer = (e: PointerEvent) => { if (mine && (e.pointerType === 'mouse' || e.buttons)) aim = e.clientX - c.getBoundingClientRect().left; };
  const press = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (e.type === 'keydown') { if (!mine) return; e.preventDefault(); keys.add(e.key); } else { keys.delete(e.key); aim = x; } } };
  const off = () => keys.clear();
  c.addEventListener('pointermove', steer); c.addEventListener('pointerdown', steer);
  c.addEventListener('keydown', press); c.addEventListener('keyup', press); c.addEventListener('blur', off);
  document.addEventListener('visibilitychange', again);
  const see = new ResizeObserver(size);
  see.observe(c);
  size();
  for (let y = 40; y < h * .55; y += 95) add(y);
  paint();

  return {
    seen(v) { on = v; again(); },
    play(v) { mine = v; keys.clear(); aim = x; if (v) floes = floes.filter((f) => Math.abs(f.y - boatY()) > 130 || Math.abs(f.x - x) > 90); again(); },
    end() { on = false; cancelAnimationFrame(frame); see.disconnect(); document.removeEventListener('visibilitychange', again);
      c.removeEventListener('pointermove', steer); c.removeEventListener('pointerdown', steer); c.removeEventListener('keydown', press); c.removeEventListener('keyup', press); c.removeEventListener('blur', off); },
  };
}
