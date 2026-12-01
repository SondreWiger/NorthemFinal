import QRCode from 'qrcode';

/**
 * A QR code as one SVG path, drawn on the server: crisp at any print size and
 * no client code. `quiet` is the white margin in modules; scanners want about
 * two at these sizes, and labels keep it inside their own padding.
 */
export function qrPath(text: string, ecl: 'L' | 'M' | 'Q' | 'H' = 'M') {
  const q = QRCode.create(text, { errorCorrectionLevel: ecl });
  const n = q.modules.size;
  const d: string[] = [];
  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < n) {
      if (!q.modules.get(y, x)) { x++; continue; }
      let run = 1;
      while (x + run < n && q.modules.get(y, x + run)) run++;
      d.push(`M${x} ${y}h${run}v1h-${run}z`);
      x += run;
    }
  }
  return { size: n, d: d.join(''), version: q.version };
}

export function Qr({ text, quiet = 1, className, title, ecl }: { text: string; quiet?: number; className?: string; title?: string; ecl?: 'L' | 'M' | 'Q' | 'H' }) {
  const { size, d } = qrPath(text, ecl);
  const box = size + quiet * 2;
  return (
    <svg className={className} viewBox={`${-quiet} ${-quiet} ${box} ${box}`} shapeRendering="crispEdges" role="img" aria-label={title ?? text}>
      <rect x={-quiet} y={-quiet} width={box} height={box} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}
