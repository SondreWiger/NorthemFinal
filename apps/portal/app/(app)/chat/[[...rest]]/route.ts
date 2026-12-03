import { NextResponse, type NextRequest } from 'next/server';
import { suiteOpenHref } from '@northem/core/suite';

// Chat moved to Philia, the team's intranet. Old /chat links (bookmarks, mails,
// notifications) land there, signed in, instead of on a dead page.
export function GET(request: NextRequest) {
  return NextResponse.redirect(new URL(suiteOpenHref('philia', '/channels/@me'), request.nextUrl.origin));
}
