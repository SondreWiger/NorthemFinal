import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '@northem/core/supabase/server';

export async function POST(request: NextRequest) {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL('/', request.nextUrl.origin), { status: 303 });
}
