import { NextResponse, type NextRequest } from 'next/server';
import { parseScan, pad2 } from '@northem/core/inventory';

// Short links printed in label QR codes: /i/01210 opens the item, /i/K01 the kit.
// The proxy sends /I/... (upper-case, for the smaller QR mode) here too.
export async function GET(req: NextRequest, ctx: RouteContext<'/i/[code]'>) {
  const { code } = await ctx.params;
  const hit = parseScan(code);
  const url = req.nextUrl.clone();
  url.search = '';
  url.pathname = !hit ? '/inventory' : hit.kind === 'item' ? `/inventory/${hit.code}` : `/inventory/kits/${pad2(hit.kit)}`;
  return NextResponse.redirect(url);
}
