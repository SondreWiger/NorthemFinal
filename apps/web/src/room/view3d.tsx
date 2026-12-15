'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { type Plan, type Item, type Sel, bounds, dir, wallLen } from './model';
import { entry, shapeOf } from './catalog';

// A plain 3D read of the plan: walls with real openings, floors, simple
// furniture volumes. Plan (x, y) maps to world (x, -, y); 1 unit = 1 cm.

export function View3D({ plan, sel, cut, fitKey }: { plan: Plan; sel: Sel; cut: boolean; fitKey: number }) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ scene: THREE.Scene; group: THREE.Group; camera: THREE.PerspectiveCamera; controls: OrbitControls; render: () => void; framed: boolean } | null>(null);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#121213');
    const camera = new THREE.PerspectiveCamera(45, 1, 5, 20000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;

    scene.add(new THREE.HemisphereLight('#f4f1ea', '#3a3936', 1.3));
    const sun = new THREE.DirectionalLight('#fff6e8', 2.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    scene.add(sun, sun.target);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), new THREE.MeshStandardMaterial({ color: '#19191a', roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.5; ground.receiveShadow = true;
    scene.add(ground);
    const grid = new THREE.GridHelper(6000, 60, '#2a2a2c', '#202022');
    grid.position.y = -0.4;
    scene.add(grid);

    const group = new THREE.Group();
    scene.add(group);

    let raf = 0;
    const render = () => { renderer.render(scene, camera); };
    const loop = () => { raf = requestAnimationFrame(loop); if (controls.update()) render(); };
    controls.addEventListener('change', render);
    const resize = () => {
      const r = el.getBoundingClientRect();
      renderer.setSize(r.width, r.height, false);
      renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
      camera.aspect = r.width / Math.max(1, r.height); camera.updateProjectionMatrix();
      render();
    };
    const ro = new ResizeObserver(resize); ro.observe(el);
    api.current = { scene, group, camera, controls, render, framed: false };
    // Sun follows the plan's size.
    (api.current as unknown as { sun: THREE.DirectionalLight }).sun = sun;
    resize(); loop();
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); controls.dispose();
      disposeGroup(group); renderer.dispose(); el.removeChild(renderer.domElement); api.current = null;
    };
  }, []);

  useEffect(() => {
    const a = api.current; if (!a) return;
    disposeGroup(a.group);
    build(plan, sel, a.group, cut ? 110 : Infinity);
    const b = bounds(plan), cx = (b.x0 + b.x1) / 2, cz = (b.y0 + b.y1) / 2, span = Math.max(400, b.x1 - b.x0, b.y1 - b.y0);
    const sun = (a as unknown as { sun: THREE.DirectionalLight }).sun;
    sun.position.set(cx - span * 0.6, span * 1.2, cz + span * 0.9);
    sun.target.position.set(cx, 0, cz);
    const sc = sun.shadow.camera; sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 10; sc.far = span * 4; sc.updateProjectionMatrix();
    if (!a.framed) { frame(a.camera, a.controls, plan); a.framed = true; }
    a.controls.update(); a.render();
  }, [plan, sel, cut]);

  useEffect(() => { const a = api.current; if (a && fitKey) { frame(a.camera, a.controls, plan); a.controls.update(); a.render(); } }, [fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={host} className="rp-3d" />;
}

// Look at the whole plan from the south-east, about 40° down.
function frame(camera: THREE.PerspectiveCamera, controls: OrbitControls, plan: Plan) {
  const b = bounds(plan), cx = (b.x0 + b.x1) / 2, cz = (b.y0 + b.y1) / 2;
  const r = Math.max(250, Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 2);
  const fov = (camera.fov * Math.PI) / 180, fit = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * camera.aspect));
  const dist = (r * 1.08) / Math.sin(fit / 2);
  const dirv = new THREE.Vector3(0.45, 0.85, 1).normalize();
  controls.target.set(cx, 40, cz);
  camera.position.set(cx + dirv.x * dist, 40 + dirv.y * dist, cz + dirv.z * dist);
}

function disposeGroup(g: THREE.Group) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
  });
  g.clear();
}

const mat = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });

function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.1, w), Math.max(0.1, h), Math.max(0.1, d)), m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// `cap` cuts every wall at that height (dollhouse view) so you can see in.
function build(plan: Plan, sel: Sel, g: THREE.Group, cap: number) {
  const wallM = mat('#e7e4de', { roughness: 0.95 });
  const wallSel = mat('#ffb08a', { roughness: 0.9 });
  const floorM = mat('#b9a58b', { roughness: 0.8 });
  const frameM = mat('#f2f1ee', { roughness: 0.6 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: '#cfe3ea', transparent: true, opacity: 0.25, roughness: 0.05, metalness: 0 });
  const doorM = mat('#d9d3c8', { roughness: 0.7 });

  for (const r of plan.rooms) {
    const shape = new THREE.Shape(r.pts.map((p) => new THREE.Vector2(p.x, -p.y)));
    const f = new THREE.Mesh(new THREE.ShapeGeometry(shape), floorM);
    f.rotation.x = -Math.PI / 2; f.position.y = 0.2; f.receiveShadow = true;
    g.add(f);
  }

  for (const w of plan.walls) {
    const L = wallLen(w); if (L < 1) continue;
    const d = dir(w);
    const wg = new THREE.Group();
    wg.position.set(w.a.x, 0, w.a.y);
    wg.rotation.y = -Math.atan2(d.y, d.x);
    const m = sel?.type === 'wall' && sel.id === w.id ? wallSel : wallM;
    // Join corners: walls that meet another wall grow by half a thickness.
    const joined = (p: { x: number; y: number }) => plan.walls.some((o) => o.id !== w.id && (Math.hypot(o.a.x - p.x, o.a.y - p.y) < 0.5 || Math.hypot(o.b.x - p.x, o.b.y - p.y) < 0.5));
    const s0 = joined(w.a) ? -w.t / 2 : 0, s1 = joined(w.b) ? L + w.t / 2 : L;
    const ops = plan.openings.filter((o) => o.wall === w.id).map((o) => ({ ...o, x0: o.at - o.w / 2, x1: o.at + o.w / 2 })).sort((a, b) => a.x0 - b.x0);
    let cur = s0;
    const seg = (x0: number, x1: number, y0: number, y1: number) => { y1 = Math.min(y1, cap); if (x1 - x0 > 0.2 && y1 - y0 > 0.2) wg.add(box(x1 - x0, y1 - y0, w.t, m, (x0 + x1) / 2, y0, 0)); };
    for (const o of ops) {
      seg(cur, o.x0, 0, w.h);
      seg(o.x0, o.x1, 0, o.sill);
      seg(o.x0, o.x1, Math.min(w.h, o.sill + o.h), w.h);
      const cx = (o.x0 + o.x1) / 2;
      if (o.kind === 'window') {
        const top = Math.min(o.sill + o.h, cap), vh = top - o.sill;
        if (vh > 2) {
          wg.add(box(o.w, 4, w.t + 2, frameM, cx, o.sill, 0));
          if (top === o.sill + o.h) wg.add(box(o.w, 4, w.t + 2, frameM, cx, top - 4, 0));
          wg.add(box(4, vh, w.t + 2, frameM, o.x0 + 2, o.sill, 0));
          wg.add(box(4, vh, w.t + 2, frameM, o.x1 - 2, o.sill, 0));
          wg.add(box(3, vh, 4, frameM, cx, o.sill, 0));
          const glass = box(o.w - 6, vh - 3, 1, glassM, cx, o.sill + 3, 0); glass.castShadow = false; wg.add(glass);
        }
      } else {
        // Leaf open at 30° into the swing side.
        const side = o.flip ? -1 : 1, hingeX = o.hinge ? o.x1 : o.x0;
        const pivot = new THREE.Group();
        pivot.position.set(hingeX, 0, (side * w.t) / 2);
        const leafW = o.w - 2;
        const leaf = box(leafW, Math.min(o.h, cap) - 1, 4, doorM, (o.hinge ? -1 : 1) * leafW / 2, 0, 0);
        pivot.add(leaf);
        pivot.rotation.y = -(o.hinge ? -1 : 1) * side * (Math.PI / 6);
        wg.add(pivot);
        if (o.h + 4 <= cap) wg.add(box(o.w + 6, 4, w.t + 2, frameM, cx, o.h, 0));
      }
      cur = o.x1;
    }
    seg(cur, s1, 0, w.h);
    g.add(wg);
  }

  for (const it of plan.items) g.add(furniture(it, sel?.type === 'item' && sel.id === it.id));
}

function furniture(it: Item, selected: boolean) {
  const grp = new THREE.Group();
  grp.position.set(it.x, it.z ?? 0, it.y);
  grp.rotation.y = (-it.rot * Math.PI) / 180;
  const m = mat(it.color, selected ? { emissive: new THREE.Color('#ff6a2b'), emissiveIntensity: 0.35 } : {});
  const dark = mat('#2a2a2b');
  const soft = mat('#efece6');
  const metal = mat('#a9adb0', { metalness: 0.6, roughness: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfe3ea', transparent: true, opacity: 0.22, roughness: 0.05 });
  const { w, d, h } = it;
  const e = entry(it.kind), n = e?.n ?? 1;
  const x0 = -w / 2, z0 = -d / 2;  // back of the piece is -z (plan -y)
  const legs = (top: number, inset = 4, t = 4) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => grp.add(box(t, top, t, dark, a! * (w / 2 - inset), 0, b! * (d / 2 - inset))));
  const cyl = (r: number, hh: number, material: THREE.Material, y = 0, x = 0, z = 0, r2 = r, open = false) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r2, hh, 28, 1, open), material); c.position.set(x, y + hh / 2, z); c.castShadow = true; c.receiveShadow = true; grp.add(c); return c;
  };
  const noShadow = (o: THREE.Mesh) => { o.castShadow = false; return o; };
  switch (shapeOf(it.kind)) {
    case 'sofa': {
      const arm = Math.min(20, w * 0.18), back = Math.min(22, d * 0.25), seat = h * 0.5;
      grp.add(box(w, seat - 8, d, m, 0, 8, 0));
      grp.add(box(w, h - 8, back, m, 0, 8, z0 + back / 2));
      grp.add(box(arm, h * 0.72 - 8, d, m, x0 + arm / 2, 8, 0));
      grp.add(box(arm, h * 0.72 - 8, d, m, -x0 - arm / 2, 8, 0));
      legs(8, 6, 3);
      break;
    }
    case 'sofaL': {
      const sd = Math.min(95, d * 0.55), cw = Math.min(100, w * 0.38), seat = h * 0.5;
      grp.add(box(w, seat - 8, sd, m, 0, 8, z0 + sd / 2));
      grp.add(box(cw, seat - 8, d - sd, m, -x0 - cw / 2, 8, z0 + sd + (d - sd) / 2));
      grp.add(box(w, h - 8, 22, m, 0, 8, z0 + 11));
      grp.add(box(20, h * 0.72 - 8, sd, m, x0 + 10, 8, z0 + sd / 2));
      grp.add(box(20, h * 0.72 - 8, d, m, -x0 - 10, 8, 0));
      break;
    }
    case 'bed':
      grp.add(box(w, 28, d, m, 0, 6, 0));
      grp.add(box(w - 4, 20, d - 10, soft, 0, 30, 5));
      grp.add(box(w, 100, 8, m, 0, 0, z0 + 4));
      legs(6, 8, 5);
      break;
    case 'bunk': case 'loft': {
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => grp.add(box(6, h, 6, m, a! * (w / 2 - 3), 0, b! * (d / 2 - 3))));
      const top = h - 40;
      grp.add(box(w, 8, d, m, 0, top, 0)); grp.add(box(w - 8, 14, d - 10, soft, 0, top + 8, 0));
      grp.add(box(w, 20, 3, m, 0, top + 16, z0 + 1.5)); grp.add(box(w, 20, 3, m, 0, top + 16, -z0 - 1.5));
      if (shapeOf(it.kind) === 'bunk') { grp.add(box(w, 8, d, m, 0, 15, 0)); grp.add(box(w - 8, 14, d - 10, soft, 0, 23, 0)); }
      else grp.add(box(w - 12, 74, d * 0.45, mat('#d8d3ca'), 0, 0, -d * 0.2));
      break;
    }
    case 'crib':
      grp.add(box(w, 12, d, m, 0, 25, 0)); grp.add(box(w - 6, 10, d - 6, soft, 0, 37, 0));
      for (const [bw, bd, bx, bz] of [[w, 3, 0, z0 + 1.5], [w, 3, 0, -z0 - 1.5], [3, d, x0 + 1.5, 0], [3, d, -x0 - 1.5, 0]] as const) grp.add(box(bw, h, bd, m, bx, 0, bz));
      break;
    case 'table': case 'desk': case 'cornerdesk':
      if (shapeOf(it.kind) === 'cornerdesk') {
        const dd = Math.min(75, d * 0.6), rw = Math.min(70, w * 0.45);
        grp.add(box(w, 3, dd, m, 0, h - 3, z0 + dd / 2)); grp.add(box(rw, 3, d - dd, m, -x0 - rw / 2, h - 3, z0 + dd + (d - dd) / 2));
        grp.add(box(4, h - 3, dd - 8, dark, x0 + 4, 0, z0 + dd / 2)); grp.add(box(rw - 8, h - 3, 4, dark, -x0 - rw / 2, 0, -z0 - 4));
      } else { grp.add(box(w, 4, d, m, 0, h - 4, 0)); legs(h - 4, 5, 4); }
      break;
    case 'bench': grp.add(box(w, 5, d, m, 0, h - 5, 0)); legs(h - 5, 4, 4); break;
    case 'roundtable': cyl(w / 2, 4, m, h - 4); cyl(3, h - 4, dark, 0); cyl(w / 4, 2, dark, 0); break;
    case 'chair':
      grp.add(box(w, 5, d, m, 0, Math.min(44, h * 0.5), 0));
      grp.add(box(w, h - Math.min(49, h * 0.55), 5, m, 0, Math.min(49, h * 0.55), z0 + 2.5));
      legs(Math.min(44, h * 0.5), 3, 3);
      break;
    case 'officechair':
      cyl(w * 0.45, 3, dark, 2); cyl(2.5, 40, metal, 4);
      grp.add(box(w * 0.8, 8, d * 0.8, m, 0, 44, 0)); grp.add(box(w * 0.75, h - 56, 7, m, 0, 56, z0 + d * 0.12));
      break;
    case 'stool': cyl(w / 2, h, m, 0, 0, 0, w / 2 * 0.92).scale.z = d / w; break;
    case 'storage': case 'wardrobe': case 'counter': case 'sink': case 'stove': case 'fridge': case 'washer': {
      const k = shapeOf(it.kind), plinth = k === 'counter' || k === 'sink' || k === 'stove' || k === 'washer' ? 8 : 0;
      grp.add(box(w, h - plinth, d, m, 0, plinth, 0));
      if (plinth) grp.add(box(w - 4, plinth, d - 6, dark, 0, 0, -2));
      const doors = k === 'storage' || k === 'wardrobe' ? Math.max(1, n) : 1;
      for (let i = 1; i < doors; i++) grp.add(box(0.6, h - plinth - 4, 0.6, dark, x0 + (w / doors) * i, plinth + 2, -z0 + 0.3));
      if (k === 'counter' || k === 'sink' || k === 'stove') grp.add(box(w + 1, 3, d + 2, mat(k === 'stove' ? '#1d1d1f' : '#cfcac1'), 0, h - 3, 1));
      if (k === 'sink') grp.add(noShadow(box(w * 0.55, 1, d * 0.45, metal, 0, h, 0)));
      if (k === 'washer') cyl(Math.min(w, h) * 0.3, 1, glass, 0).rotation.x = Math.PI / 2;
      break;
    }
    case 'cubeshelf': case 'shelf': {
      const cols = shapeOf(it.kind) === 'cubeshelf' ? Math.max(1, n) : 1, t = 2.5;
      const rows = shapeOf(it.kind) === 'cubeshelf' ? Math.max(1, Math.round(h / 37)) : Math.max(2, Math.round(h / 36));
      grp.add(box(t, h, d, m, x0 + t / 2, 0, 0)); grp.add(box(t, h, d, m, -x0 - t / 2, 0, 0));
      grp.add(box(w, t, d, m, 0, 0, 0)); grp.add(box(w, t, d, m, 0, h - t, 0)); grp.add(box(w, h, 1, m, 0, 0, z0 + 0.5));
      for (let i = 1; i < rows; i++) grp.add(box(w - 2 * t, t, d - 1, m, 0, (h / rows) * i - t / 2, 0.5));
      for (let i = 1; i < cols; i++) grp.add(box(t, h, d, m, x0 + (w / cols) * i, 0, 0));
      break;
    }
    case 'toilet': grp.add(box(w, h, d * 0.28, m, 0, 0, z0 + d * 0.14)); grp.add(box(w, 40, d * 0.72, m, 0, 0, d * 0.14)); break;
    case 'basin':
      if (h > 60 && w > 70) { grp.add(box(w, h - 14, d, mat('#e9e8e6'), 0, 0, 0)); grp.add(box(w, 14, d, m, 0, h - 14, 0)); }
      else { grp.add(box(w, 14, d, m, 0, h - 14, 0)); grp.add(box(w * 0.3, h - 14, d * 0.3, m, 0, 0, z0 + d * 0.2)); }
      break;
    case 'shower': { grp.add(box(w, 4, d, m, 0, 0, 0)); grp.add(noShadow(box(1, h, d, glass, -x0, 0, 0))); grp.add(noShadow(box(w, h, 1, glass, 0, 0, -z0))); break; }
    case 'bath': grp.add(box(w, h, d, m, 0, 0, 0)); grp.add(noShadow(box(w - 12, 1, d - 12, mat('#dfe6e8'), 0, h - 6, 0))); break;
    case 'rug': { grp.add(noShadow(box(w, 1, d, m, 0, 0.3, 0))); break; }
    case 'roundrug': { if (it.kind === 'drums') { cyl(25, 40, m, 0, 0, d * 0.15); cyl(18, 30, m, 45, -w * 0.15, -d * 0.05); cyl(18, 30, m, 45, w * 0.15, -d * 0.05); cyl(22, 2, mat('#c9a64a'), 95, -w * 0.38, 0); cyl(22, 2, mat('#c9a64a'), 100, w * 0.38, 0); cyl(25, 6, dark, 50, 0, d * 0.4); } else noShadow(cyl(w / 2, 1, m, 0.3)).scale.z = d / w; break; }
    case 'plant': {
      cyl(w * 0.3, h * 0.28, mat('#c9c3b8'), 0, 0, 0, w * 0.24);
      const leaves = new THREE.Mesh(new THREE.SphereGeometry(w / 2, 16, 12), m); leaves.position.y = h * 0.62; leaves.scale.y = (h * 0.7) / w; leaves.castShadow = true; grp.add(leaves);
      break;
    }
    case 'lamp': {
      if (h < 40) { cyl(w / 2, h, soft, 0, 0, 0, w * 0.2, true); grp.add(box(1, 60, 1, dark, 0, h, 0)); break; }
      cyl(w * 0.35, 3, dark, 0); cyl(1.2, h - 30, dark, 3);
      cyl(w * 0.3, 30, soft, h - 30, 0, 0, w / 2, true);
      break;
    }
    case 'stand': cyl(w * 0.4, 2, dark, 0); cyl(1.5, h, m, 0); if (it.kind === 'guitar') grp.add(box(36, 95, 9, m, 0, 5, 0)); break;
    case 'screen': {
      const stand = d > 8, panelH = stand ? h - 8 : h;
      const panel = box(w, panelH, 3.5, mat('#141416', { roughness: 0.35 }), 0, stand ? 8 : 0, z0 + (stand ? d * 0.35 : 2));
      grp.add(panel);
      if (it.kind === 'projscreen') panel.material = mat('#f4f4f2');
      if (stand) { grp.add(box(w * 0.35, 1.5, d * 0.9, dark, 0, 0, 0)); grp.add(box(6, 10, 3, dark, 0, 0, z0 + d * 0.35 - 3)); }
      break;
    }
    case 'tower': grp.add(box(w, h, d, m, 0, 0, 0)); grp.add(noShadow(box(w - 4, h - 10, 0.5, mat('#3a3d44', { emissive: new THREE.Color('#2a3b55'), emissiveIntensity: 0.4 }), 0, 6, -z0 + 0.3))); break;
    case 'printer': grp.add(box(w, h, d, m, 0, 0, 0)); grp.add(box(w * 0.6, 1, d * 0.3, soft, 0, h, z0 + d * 0.2)); grp.add(box(w * 0.7, 2, 8, dark, 0, h * 0.25, -z0 + 3)); break;
    case 'printer3d': {
      grp.add(box(w, 8, d, m, 0, 0, 0));
      const bed = Math.min(w, d) * 0.62;
      grp.add(box(bed, 1.5, bed, metal, 0, 12, 2));
      grp.add(box(3, h - 8, 4, m, x0 + 3, 8, 0)); grp.add(box(3, h - 8, 4, m, -x0 - 3, 8, 0));
      grp.add(box(w, 4, 4, m, 0, h - 4, 0)); grp.add(box(w - 6, 2, 3, dark, 0, h * 0.55, 0)); grp.add(box(6, 8, 6, dark, 0, h * 0.55 - 3, 2));
      break;
    }
    case 'printer3dE': {
      grp.add(box(w, 6, d, m, 0, 0, 0)); grp.add(box(w, 4, d, m, 0, h - 4, 0));
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => grp.add(box(2.5, h, 2.5, m, a! * (w / 2 - 1.25), 0, b! * (d / 2 - 1.25))));
      grp.add(box(w - 2, h - 10, 1, m, 0, 6, z0 + 0.5)); grp.add(box(1, h - 10, d - 2, m, x0 + 0.5, 6, 0)); grp.add(box(1, h - 10, d - 2, m, -x0 - 0.5, 6, 0));
      grp.add(noShadow(box(w - 4, h - 10, 0.6, glass, 0, 6, -z0 - 0.3)));
      grp.add(box(Math.min(w, d) * 0.6, 1.5, Math.min(w, d) * 0.6, metal, 0, h * 0.25, 0));
      break;
    }
    case 'rack': grp.add(box(w, h, d, m, 0, 0, 0)); for (let i = 1; i < 6; i++) grp.add(noShadow(box(w - 8, 0.6, 0.5, mat('#4a4a4d'), 0, (h / 6) * i, -z0 + 0.3))); break;
    case 'speaker': grp.add(box(w, h, d, m, 0, 0, 0)); cyl(Math.min(w, h) * 0.3, 1, dark, 0, 0, 0).rotation.x = Math.PI / 2; grp.children[grp.children.length - 1]!.position.set(0, h * 0.4, -z0 + 0.5); break;
    case 'tripod': {
      const r = Math.min(w, d) / 2, head = e?.n;
      const top = h - (head ? head * 0.6 : 10);
      for (const a of [0, 2.094, 4.189]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, Math.hypot(r, top * 0.45), 6), dark);
        leg.position.set(Math.sin(a) * r / 2, top * 0.225, Math.cos(a) * r / 2);
        leg.rotation.set(Math.cos(a) * Math.atan2(r, top * 0.45), 0, -Math.sin(a) * Math.atan2(r, top * 0.45)); leg.castShadow = true; grp.add(leg);
      }
      cyl(1.3, top, dark, 0);
      if (head) { grp.add(box(head, head * 0.6, head * 0.6 * 0.6, it.kind === 'softbox' ? soft : m, 0, top, 0)); }
      else grp.add(box(14, 10, 18, m, 0, top, 0));
      break;
    }
    case 'backdrop':
      for (const sx of [x0 + 10, -x0 - 10]) { cyl(1.5, h, dark, 0, sx); cyl(20, 1, dark, 0, sx); }
      grp.add(noShadow(box(w - 20, h - 10, 0.5, mat('#e8e6e0'), 0, 0, 0)));
      break;
    case 'piano':
      if (it.kind === 'epiano') { grp.add(box(w, 12, d, m, 0, h - 12, 0)); grp.add(box(3, h - 12, d, m, x0 + 2, 0, 0)); grp.add(box(3, h - 12, d, m, -x0 - 2, 0, 0)); }
      else { grp.add(box(w, h, d * 0.6, m, 0, 0, z0 + d * 0.3)); grp.add(box(w, 10, d * 0.4, m, 0, h * 0.58, -z0 - d * 0.2)); }
      grp.add(box(w - 8, 1.5, 12, soft, 0, (it.kind === 'epiano' ? h : h * 0.58 + 10), -z0 - 7));
      break;
    default: grp.add(box(w, Math.max(0.5, h), d, m, 0, 0, 0));
  }
  if (selected) {
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 4, h + 4, d + 4)), new THREE.LineBasicMaterial({ color: '#ff6a2b' }));
    edges.position.y = h / 2; grp.add(edges);
  }
  return grp;
}
