'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { type Plan, type Item, type Sel, bounds, dir, wallLen } from './model';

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
  grp.position.set(it.x, 0, it.y);
  grp.rotation.y = (-it.rot * Math.PI) / 180;
  const m = mat(it.color, selected ? { emissive: new THREE.Color('#ff6a2b'), emissiveIntensity: 0.35 } : {});
  const dark = mat('#2a2a2b');
  const soft = mat('#efece6');
  const { w, d, h } = it;
  const x0 = -w / 2, z0 = -d / 2;  // back of the piece is -z (plan -y)
  const legs = (top: number, inset = 4, t = 4) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => grp.add(box(t, top, t, dark, a! * (w / 2 - inset), 0, b! * (d / 2 - inset))));
  switch (it.kind) {
    case 'sofa': case 'sofa2': case 'armchair': {
      const arm = Math.min(20, w * 0.18), back = Math.min(22, d * 0.25), seat = h * 0.5;
      grp.add(box(w, seat - 8, d, m, 0, 8, 0));
      grp.add(box(w, h - 8, back, m, 0, 8, z0 + back / 2));
      grp.add(box(arm, h * 0.72 - 8, d, m, x0 + arm / 2, 8, 0));
      grp.add(box(arm, h * 0.72 - 8, d, m, -x0 - arm / 2, 8, 0));
      legs(8, 6, 3);
      break;
    }
    case 'bed': case 'bed90':
      grp.add(box(w, 28, d, m, 0, 6, 0));
      grp.add(box(w - 4, 20, d - 10, soft, 0, 30, 5));
      grp.add(box(w, 100, 8, m, 0, 0, z0 + 4));
      legs(6, 8, 5);
      break;
    case 'dining': case 'desk': case 'coffee': case 'nightstand': case 'round':
      if (it.kind === 'round') { const top = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, 4, 40), m); top.position.y = h - 2; top.castShadow = true; grp.add(top); grp.add(box(6, h - 4, 6, dark, 0, 0, 0)); }
      else if (it.kind === 'nightstand') grp.add(box(w, h, d, m, 0, 0, 0));
      else { grp.add(box(w, 4, d, m, 0, h - 4, 0)); legs(h - 4, 5, 4); }
      break;
    case 'chair': case 'officechair':
      grp.add(box(w, 5, d, m, 0, 44, 0));
      grp.add(box(w, h - 49, 5, m, 0, 49, z0 + 2.5));
      if (it.kind === 'chair') legs(44, 3, 3); else grp.add(box(5, 44, 5, dark, 0, 0, 0));
      break;
    case 'rug': { const r = box(w, 1, d, m, 0, 0.3, 0); r.castShadow = false; grp.add(r); break; }
    case 'plant': {
      grp.add(box(w * 0.6, h * 0.3, d * 0.6, mat('#c9c3b8'), 0, 0, 0));
      const leaves = new THREE.Mesh(new THREE.SphereGeometry(w / 2, 16, 12), m); leaves.position.y = h * 0.65; leaves.scale.y = 1.3; leaves.castShadow = true; grp.add(leaves);
      break;
    }
    case 'lamp': {
      grp.add(box(w * 0.7, 3, d * 0.7, dark, 0, 0, 0)); grp.add(box(2.5, h - 30, 2.5, dark, 0, 3, 0));
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.3, w / 2, 30, 24, 1, true), soft); shade.position.y = h - 15; grp.add(shade);
      break;
    }
    case 'toilet': grp.add(box(w, h, d * 0.28, m, 0, 0, z0 + d * 0.14)); grp.add(box(w, 40, d * 0.72, m, 0, 0, d * 0.14)); break;
    case 'basin': grp.add(box(w, 14, d, m, 0, h - 14, 0)); grp.add(box(w * 0.3, h - 14, d * 0.3, m, 0, 0, z0 + d * 0.2)); break;
    case 'shower': { grp.add(box(w, 4, d, m, 0, 0, 0)); const gl = box(1, h, d, new THREE.MeshPhysicalMaterial({ color: '#cfe3ea', transparent: true, opacity: 0.25 }), -x0, 0, 0); gl.castShadow = false; grp.add(gl); break; }
    default: grp.add(box(w, h, d, m, 0, 0, 0));
  }
  if (selected) {
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 4, h + 4, d + 4)), new THREE.LineBasicMaterial({ color: '#ff6a2b' }));
    edges.position.y = h / 2; grp.add(edges);
  }
  return grp;
}
