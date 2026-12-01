import { NextResponse, type NextRequest } from 'next/server';
import { SUITE_APPS, SUITE_START_PATH, isSuiteApp, ssoReady } from '@northem/core/suite';

/**
 * GET /suite/open?app=philia&to=/channels
 *
 * Opens an app already signed in. We start the app's own hand-off, which comes
 * straight back to /oauth/<app> here, finds the portal session and returns.
 * One hop each way, no password. Apps without the hand-off open as a link.
 */
export function GET(request: NextRequest) {
  const appId = request.nextUrl.searchParams.get('app');
  if (!isSuiteApp(appId)) return NextResponse.redirect(new URL('/apps', request.nextUrl.origin));
  const app = SUITE_APPS[appId];
  const to = request.nextUrl.searchParams.get('to') ?? '/';
  const path = to.startsWith('/') && !to.startsWith('//') && !/[\\\u0000-\u001f]/.test(to) ? to : '/';
  const dest = ssoReady(app)
    ? `${app.url()}${SUITE_START_PATH}?next=${encodeURIComponent(path)}`
    : `${app.url()}${path}`;
  return NextResponse.redirect(dest);
}
