import { NextResponse, type NextRequest } from 'next/server';
import { getSession } from '@northem/core/session';
import { CONDITION_LABEL, STATUS_LABEL } from '@northem/core/inventory';
import { listItems } from '@/inventory/data';

// The gear list as CSV, with the same filters as the list page. Opens in Excel and Numbers.
export async function GET(req: NextRequest) {
  const s = await getSession();
  if (!s?.role || !s.atLeast('crew')) return new NextResponse('Not allowed', { status: 403 });
  const p = req.nextUrl.searchParams;
  const items = await listItems(s.org.id, {
    q: p.get('q') ?? undefined, kit: p.get('kit') ? Number(p.get('kit')) : undefined, category: p.get('category') ? Number(p.get('category')) : undefined,
    status: p.get('status') ?? undefined, project: p.get('project') ?? undefined, holder: p.get('mine') ? s.userId : undefined, limit: 10000,
  });
  const cols = ['code', 'name', 'kit', 'category', 'brand', 'model', 'serial', 'status', 'condition', 'holder', 'production', 'last seen', 'last place', 'value_nok', 'purchased', 'warranty until', 'tags'];
  const cell = (v: unknown) => { const t = v == null ? '' : String(v); return /[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const lines = [cols.join(','), ...items.map((i) => [
    `'${i.code}`, i.name, `${String(i.kit_code).padStart(2, '0')} ${i.kit_name}`, `${i.category_code} ${i.category_name}`, i.brand, i.model, i.serial,
    STATUS_LABEL[i.status], CONDITION_LABEL[i.condition], i.holder_name ?? i.holder_note, i.project_title, i.last_seen_at, i.last_place, i.value_nok,
    i.purchased_at, i.warranty_until, i.tags.join(' '),
  ].map(cell).join(','))];
  return new NextResponse('﻿' + lines.join('\r\n'), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="gear-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
}
