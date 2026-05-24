import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Match all pathnames except for:
  // - API routes (/api/...)
  // - Static files (/_next/static/...)
  // - Public files (/public/...)
  // - Files with extensions (favicon.ico, etc.)
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icons|manifest.json|.*\\..*).*)",
    "/",
    "/(en|bn)/:path*",
  ],
};
