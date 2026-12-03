import { NextResponse, type NextRequest } from 'next/server';
import { suiteOpenHref } from '@northem/core/suite';

// Scripts are read and written in Screenplay Studio. Old /scripts links open it, signed in.
export function GET(request: NextRequest) {
  return NextResponse.redirect(new URL(suiteOpenHref('screenplay_studio', '/dashboard'), request.nextUrl.origin));
}
