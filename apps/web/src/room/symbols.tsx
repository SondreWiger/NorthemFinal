import type { Item } from './model';

// Top-down plan symbols, drawn around the item's centre in cm. The front of
// every piece faces +y. Lines stay 1px whatever the zoom (non-scaling-stroke).

const L = { vectorEffect: 'non-scaling-stroke' as const };

export function Symbol({ it }: { it: Item }) {
  const { w, d } = it;
  const x = -w / 2, y = -d / 2;
  const body = <rect x={x} y={y} width={w} height={d} rx={Math.min(4, w / 8)} className="rp-body" style={{ fill: it.color }} {...L} />;
  const line = (x1: number, y1: number, x2: number, y2: number, k?: number) => <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} className="rp-detail" {...L} />;
  const box = (bx: number, by: number, bw: number, bh: number, r = 3, k?: number) => <rect key={k} x={bx} y={by} width={bw} height={bh} rx={r} className="rp-detail" {...L} />;
  switch (it.kind) {
    case 'sofa': case 'sofa2': case 'armchair': {
      const arm = Math.min(20, w * 0.18), back = Math.min(22, d * 0.25);
      const seats = it.kind === 'sofa' ? 3 : it.kind === 'sofa2' ? 2 : 1;
      const sw = (w - arm * 2) / seats;
      return <g>{body}{box(x, y, w, back, 3)}{box(x, y, arm, d, 3)}{box(x + w - arm, y, arm, d, 3)}
        {Array.from({ length: seats - 1 }, (_, i) => line(x + arm + sw * (i + 1), y + back, x + arm + sw * (i + 1), y + d - 4, i))}</g>;
    }
    case 'bed': case 'bed90': {
      const pillows = it.kind === 'bed' ? 2 : 1, pw = (w - 12 - (pillows - 1) * 6) / pillows;
      return <g>{body}{box(x, y, w, 8, 2)}
        {Array.from({ length: pillows }, (_, i) => box(x + 6 + i * (pw + 6), y + 14, pw, 30, 6, i))}
        {line(x, y + d * 0.42, x + w, y + d * 0.42)}{line(x + w * 0.15, y + d * 0.42, x + w * 0.05, y + d * 0.7)}</g>;
    }
    case 'dining': case 'desk': case 'coffee': case 'nightstand': case 'tvbench':
      return <g>{body}{it.kind === 'tvbench' && line(x + w / 3, y + 3, x + w / 3, y + d - 3)}{it.kind === 'tvbench' && line(x + (2 * w) / 3, y + 3, x + (2 * w) / 3, y + d - 3)}
        {it.kind === 'desk' && box(x + w * 0.3, y + 6, w * 0.4, 4, 1)}</g>;
    case 'round': return <ellipse rx={w / 2} ry={d / 2} className="rp-body" style={{ fill: it.color }} {...L} />;
    case 'chair': case 'officechair':
      return <g>{it.kind === 'officechair' ? <circle r={Math.min(w, d) / 2} className="rp-body" style={{ fill: it.color }} {...L} /> : body}
        {box(x + 3, y, w - 6, Math.max(6, d * 0.16), 2)}</g>;
    case 'wardrobe': case 'shelf':
      return <g>{body}{it.kind === 'wardrobe' ? <>{line(0, y + 2, 0, y + d - 2)}{line(x + 4, y + d - 6, x + w - 4, y + d - 6)}</> : <>{line(x + 2, y + d / 2, x + w - 2, y + d / 2)}</>}</g>;
    case 'counter': case 'sink': case 'stove': case 'fridge':
      return <g>{body}{line(x, y + d - 4, x + w, y + d - 4)}
        {it.kind === 'sink' && box(x + w * 0.2, y + d * 0.2, w * 0.6, d * 0.5, 6)}
        {it.kind === 'stove' && [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => <circle key={i} cx={a! * w * 0.22} cy={b! * d * 0.2 - 2} r={Math.min(w, d) * 0.13} className="rp-detail" {...L} />)}
        {it.kind === 'fridge' && line(x + 3, y + d - 10, x + w - 3, y + d - 10)}</g>;
    case 'toilet':
      return <g><rect x={x} y={y} width={w} height={d * 0.28} rx={3} className="rp-body" style={{ fill: it.color }} {...L} />
        <ellipse cx={0} cy={y + d * 0.62} rx={w / 2} ry={d * 0.36} className="rp-body" style={{ fill: it.color }} {...L} /></g>;
    case 'basin': return <g>{body}<ellipse cx={0} cy={2} rx={w * 0.34} ry={d * 0.3} className="rp-detail" {...L} /></g>;
    case 'shower': return <g>{body}{line(x, y, x + w, y + d)}{line(x + w, y, x, y + d)}<circle r={4} className="rp-detail" {...L} /></g>;
    case 'bath': return <g>{body}<rect x={x + 6} y={y + 6} width={w - 12} height={d - 12} rx={Math.min(30, d / 2 - 6)} className="rp-detail" {...L} /></g>;
    case 'rug': return <rect x={x} y={y} width={w} height={d} className="rp-rug" style={{ fill: it.color }} {...L} />;
    case 'plant': return <g><circle r={w / 2} className="rp-body" style={{ fill: it.color }} {...L} />{[0, 60, 120].map((a) => <line key={a} x1={0} y1={-w / 2.4} x2={0} y2={w / 2.4} transform={`rotate(${a})`} className="rp-detail" {...L} />)}</g>;
    case 'lamp': return <g><circle r={w / 2} className="rp-body" style={{ fill: it.color }} {...L} /><circle r={w / 6} className="rp-detail" {...L} /></g>;
    default: return body;
  }
}
