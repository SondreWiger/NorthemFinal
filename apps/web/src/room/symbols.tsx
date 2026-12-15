import type { Item } from './model';
import { entry, shapeOf } from './catalog';

// Top-down plan symbols, drawn around the item's centre in cm. The front of
// every piece faces +y. Lines stay 1px whatever the zoom (non-scaling-stroke).

const L = { vectorEffect: 'non-scaling-stroke' as const };

export function Symbol({ it }: { it: Item }) {
  const { w, d } = it;
  const x = -w / 2, y = -d / 2;
  const n = entry(it.kind)?.n ?? 1;
  const fill = { fill: it.color };
  const body = <rect x={x} y={y} width={w} height={d} rx={Math.min(4, w / 8, d / 4)} className="rp-body" style={fill} {...L} />;
  const line = (x1: number, y1: number, x2: number, y2: number, k?: number | string) => <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} className="rp-detail" {...L} />;
  const box = (bx: number, by: number, bw: number, bh: number, r = 3, k?: number | string) => <rect key={k} x={bx} y={by} width={bw} height={bh} rx={r} className="rp-detail" {...L} />;
  const circ = (cx: number, cy: number, r: number, k?: number | string, solid = false) => <circle key={k} cx={cx} cy={cy} r={r} className={solid ? 'rp-body' : 'rp-detail'} style={solid ? fill : undefined} {...L} />;
  const splits = (count: number, inset = 3) => Array.from({ length: count - 1 }, (_, i) => line(x + (w / count) * (i + 1), y + inset, x + (w / count) * (i + 1), y + d - inset, 's' + i));

  switch (shapeOf(it.kind)) {
    case 'sofa': {
      const arm = Math.min(20, w * 0.18), back = Math.min(22, d * 0.25), sw = (w - arm * 2) / n;
      return <g>{body}{box(x, y, w, back)}{box(x, y, arm, d)}{box(x + w - arm, y, arm, d)}
        {Array.from({ length: n - 1 }, (_, i) => line(x + arm + sw * (i + 1), y + back, x + arm + sw * (i + 1), y + d - 4, i))}</g>;
    }
    case 'sofaL': {
      const sd = Math.min(95, d * 0.55), cw = Math.min(100, w * 0.38), back = 22;
      const p = `M${x} ${y} H${x + w} V${y + d} H${x + w - cw} V${y + sd} H${x} Z`;
      return <g><path d={p} className="rp-body" style={fill} {...L} />{box(x, y, w, back)}{box(x, y, 20, sd)}{box(x + w - 20, y, 20, d)}
        {line(x + w - cw, y + back, x + w - cw, y + sd)}{line(x + (w - cw) / 2, y + back, x + (w - cw) / 2, y + sd - 4)}</g>;
    }
    case 'bed': {
      const pillows = w >= 120 ? 2 : 1, pw = (w - 12 - (pillows - 1) * 6) / pillows;
      return <g>{body}{box(x, y, w, 8, 2)}
        {Array.from({ length: pillows }, (_, i) => box(x + 6 + i * (pw + 6), y + 14, pw, 30, 6, i))}
        {line(x, y + d * 0.42, x + w, y + d * 0.42)}{line(x + w * 0.15, y + d * 0.42, x + w * 0.05, y + d * 0.7)}</g>;
    }
    case 'bunk': case 'loft':
      return <g>{body}{box(x + 4, y + 4, w - 8, d - 8, 4)}{box(x + 8, y + 12, w - 16, 26, 6)}
        {line(x + w - 2, y + d * 0.55, x + w - 2, y + d * 0.85)}{line(x + w + 4, y + d * 0.55, x + w + 4, y + d * 0.85)}</g>;
    case 'crib': return <g>{body}{box(x + 4, y + 4, w - 8, d - 8, 2)}</g>;
    case 'table': case 'desk': case 'bench':
      return <g>{body}{shapeOf(it.kind) === 'desk' && box(x + w * 0.3, y + 5, w * 0.4, 3, 1)}{shapeOf(it.kind) === 'bench' && line(x + 3, 0, x + w - 3, 0)}</g>;
    case 'cornerdesk': {
      const dd = Math.min(75, d * 0.6), rw = Math.min(70, w * 0.45);
      return <path d={`M${x} ${y} H${x + w} V${y + d} H${x + w - rw} V${y + dd} H${x} Z`} className="rp-body" style={fill} {...L} />;
    }
    case 'roundtable': case 'roundrug':
      return <g><ellipse rx={w / 2} ry={d / 2} className={shapeOf(it.kind) === 'roundrug' ? 'rp-body rp-rugline' : 'rp-body'} style={fill} {...L} />
        {it.kind === 'drums' && [[-0.25, -0.1, 0.16], [0.25, -0.1, 0.16], [0, 0.2, 0.2], [-0.35, 0.25, 0.1], [0.35, 0.25, 0.12]].map(([a, b, r], i) => circ(a! * w, b! * d, r! * Math.min(w, d), i))}</g>;
    case 'chair': return <g>{body}{box(x + 3, y, w - 6, Math.max(6, d * 0.16), 2)}</g>;
    case 'officechair': return <g>{circ(0, 0, Math.min(w, d) / 2, 'b', true)}{box(x + 6, y, w - 12, Math.max(7, d * 0.18), 3)}</g>;
    case 'stool': return <g>{<ellipse rx={w / 2} ry={d / 2} className="rp-body" style={fill} {...L} />}{circ(0, 0, Math.min(w, d) * 0.3)}</g>;
    case 'storage': return <g>{body}{splits(Math.max(1, n))}{line(x + 2, y + d - 3, x + w - 2, y + d - 3)}</g>;
    case 'wardrobe': return <g>{body}{splits(Math.max(1, n))}{line(x + 4, y + d - 6, x + w - 4, y + d - 6)}</g>;
    case 'cubeshelf': return <g>{body}{splits(Math.max(1, n), 2)}{box(x + 2, y + 2, w - 4, d - 4, 1)}</g>;
    case 'shelf': return <g>{body}{line(x + 2, y + d / 2, x + w - 2, y + d / 2)}</g>;
    case 'counter': case 'sink': case 'stove': case 'fridge': {
      const k = shapeOf(it.kind);
      return <g>{body}{line(x, y + d - 4, x + w, y + d - 4)}
        {k === 'sink' && box(x + w * 0.2, y + d * 0.2, w * 0.6, d * 0.5, 6)}
        {k === 'stove' && [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => circ(a! * w * 0.22, b! * d * 0.2 - 2, Math.min(w, d) * 0.13, i))}
        {k === 'fridge' && (w > 80 ? line(0, y + 2, 0, y + d - 4) : line(x + 3, y + d - 10, x + w - 3, y + d - 10))}</g>;
    }
    case 'washer': return <g>{body}{circ(0, 2, Math.min(w, d) * 0.32)}</g>;
    case 'toilet':
      return <g><rect x={x} y={y} width={w} height={d * 0.28} rx={3} className="rp-body" style={fill} {...L} />
        <ellipse cx={0} cy={y + d * 0.62} rx={w / 2} ry={d * 0.36} className="rp-body" style={fill} {...L} /></g>;
    case 'basin': return <g>{body}<ellipse cx={0} cy={2} rx={Math.min(w * 0.34, 25)} ry={d * 0.3} className="rp-detail" {...L} /></g>;
    case 'shower': return <g>{body}{line(x, y, x + w, y + d)}{line(x + w, y, x, y + d)}{circ(0, 0, 4)}</g>;
    case 'bath': return <g>{body}<rect x={x + 6} y={y + 6} width={w - 12} height={d - 12} rx={Math.min(30, d / 2 - 6)} className="rp-detail" {...L} /></g>;
    case 'rug': return <rect x={x} y={y} width={w} height={d} className="rp-rug" style={fill} {...L} />;
    case 'plant': return <g>{circ(0, 0, w / 2, 'b', true)}{[0, 60, 120].map((a) => <line key={a} x1={0} y1={-w / 2.4} x2={0} y2={w / 2.4} transform={`rotate(${a})`} className="rp-detail" {...L} />)}</g>;
    case 'lamp': return <g>{circ(0, 0, w / 2, 'b', true)}{circ(0, 0, w / 6)}</g>;
    case 'stand': return <g>{circ(0, 0, w / 2, 'b', true)}{circ(0, 0, 2.5)}</g>;
    case 'screen': {
      const pd = Math.min(d, 6);
      return <g>{d > 8 && <rect x={x + w * 0.3} y={y} width={w * 0.4} height={d} rx={2} className="rp-body" style={fill} {...L} />}
        <rect x={x} y={y} width={w} height={pd} rx={1} className="rp-body rp-screen" {...L} /></g>;
    }
    case 'tower': return <g>{body}{line(x + 3, y + d - 4, x + w - 3, y + d - 4)}{line(x + w / 2, y + 4, x + w / 2, y + d - 8)}</g>;
    case 'printer': return <g>{body}{box(x + w * 0.15, y + d - 8, w * 0.7, 5, 1)}{box(x + w * 0.2, y + 3, w * 0.6, d * 0.25, 1)}</g>;
    case 'printer3d': case 'printer3dE': {
      const bed = Math.min(w, d) * 0.62;
      return <g>{body}{box(-bed / 2, -bed / 2 + 2, bed, bed, 1)}{line(x + 3, -2, x + w - 3, -2)}{circ(0, -2, 2.5)}
        {shapeOf(it.kind) === 'printer3dE' && line(x + 2, y + d - 2, x + w - 2, y + d - 2)}</g>;
    }
    case 'rack': return <g>{body}{Array.from({ length: 4 }, (_, i) => line(x + 4, y + (d / 5) * (i + 1), x + w - 4, y + (d / 5) * (i + 1), i))}</g>;
    case 'speaker': return <g>{body}{circ(0, d * 0.08, Math.min(w, d) * 0.32)}</g>;
    case 'tripod': {
      const r = Math.min(w, d) / 2, head = entry(it.kind)?.n;
      return <g>{[0, 120, 240].map((a) => <line key={a} x1={0} y1={0} x2={0} y2={-r} transform={`rotate(${a})`} className="rp-detail rp-strong" {...L} />)}
        {head ? <rect x={-head / 2} y={-6} width={head} height={12} rx={2} className="rp-body" style={fill} {...L} /> : circ(0, 0, 5, 'h', true)}</g>;
    }
    case 'backdrop':
      return <g>{line(x + 10, 0, x + w - 10, 0)}{[x + 10, x + w - 10].map((cx, i) => <g key={i}>{[0, 120, 240].map((a) => <line key={a} x1={cx} y1={0} x2={cx} y2={-d / 2} transform={`rotate(${a} ${cx} 0)`} className="rp-detail" {...L} />)}</g>)}</g>;
    case 'piano': return <g>{body}{box(x + 4, y + d - 14, w - 8, 10, 1)}{Array.from({ length: 12 }, (_, i) => line(x + 4 + ((w - 8) / 13) * (i + 1), y + d - 14, x + 4 + ((w - 8) / 13) * (i + 1), y + d - 4, i))}</g>;
    default: return body;
  }
}
