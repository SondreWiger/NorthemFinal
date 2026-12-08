/**
 * A still's palette and colour family, worked out in the browser from a small
 * copy of the picture: bucket the pixels, keep the five biggest buckets that
 * aren't near-duplicates, and name the family of the most present colourful one.
 */

const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

function hsl(r: number, g: number, b: number) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}

function family(h: number): string {
  if (h < 12 || h >= 345) return 'red';
  if (h < 40) return 'orange';
  if (h < 68) return 'yellow';
  if (h < 160) return 'green';
  if (h < 195) return 'teal';
  if (h < 255) return 'blue';
  if (h < 290) return 'purple';
  return 'pink';
}

export function analyse(data: Uint8ClampedArray): { palette: string[]; hue: string } {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  let sat = 0, px = 0;
  const fam = new Map<string, number>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 128) continue;
    const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const k = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    k.n++; k.r += r; k.g += g; k.b += b;
    buckets.set(key, k);
    const c = hsl(r, g, b);
    px++;
    // Colour that reads as colour: saturated and neither black nor blown out.
    if (c.s > 0.28 && c.l > 0.12 && c.l < 0.9) {
      sat++;
      const f = family(c.h);
      fam.set(f, (fam.get(f) ?? 0) + 1);
    }
  }
  const sorted = [...buckets.values()].sort((a, b) => b.n - a.n).map((k) => [k.r / k.n, k.g / k.n, k.b / k.n] as const);
  const palette: (readonly [number, number, number])[] = [];
  for (const c of sorted) {
    if (palette.every((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) > 48)) palette.push(c);
    if (palette.length === 5) break;
  }
  let hue = 'neutral';
  if (px && sat / px < 0.04) {
    const avg = sorted.slice(0, 20).reduce((s, c) => s + hsl(...c).s, 0) / Math.max(1, Math.min(20, sorted.length));
    hue = avg < 0.08 ? 'mono' : 'neutral';
  } else if (fam.size) {
    hue = [...fam].sort((a, b) => b[1] - a[1])[0]![0];
  }
  return { palette: palette.map((c) => hex(...c)), hue };
}

const encode = (c: HTMLCanvasElement, q: number) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not encode'))), 'image/jpeg', q));

/** Browsers read JPEG, PNG, WebP, GIF, AVIF (and HEIC on Safari). Everything else goes through ffmpeg. */
async function decode(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    const { decodeImage } = await import('./video');
    const png = await decodeImage(file);
    return createImageBitmap(png);
  }
}

function draw(bmp: ImageBitmap, max: number) {
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * scale)); c.height = Math.max(1, Math.round(bmp.height * scale));
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

/**
 * Shrink to at most `max` px on the long side as JPEG, make a 640 px
 * thumbnail for grids, and analyse a 64 px copy for the palette.
 */
export async function prepare(file: File, max = 2400) {
  const bmp = await decode(file);
  const c = draw(bmp, max);
  const t = draw(bmp, 640);
  const [blob, thumb] = await Promise.all([encode(c, 0.88), encode(t, 0.8)]);
  const sw = 64, sh = Math.max(1, Math.round((64 * c.height) / c.width));
  const s = document.createElement('canvas');
  s.width = sw; s.height = sh;
  const ctx = s.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, sw, sh);
  const { palette, hue } = analyse(ctx.getImageData(0, 0, sw, sh).data);
  bmp.close();
  return { blob, thumb, width: c.width, height: c.height, palette, hue };
}

/** SHA-1 of the original file, to spot a still that is already in the film. */
export async function fileHash(file: Blob): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-1', await file.arrayBuffer());
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
