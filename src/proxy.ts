import { NextResponse, type NextRequest } from "next/server";

// Spanish pages have no prefix, so /collections/all is served from /es/collections/all.
// English pages keep their /en prefix. /es/... redirects to the unprefixed URL.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // The admin panel isn't translated. Without a session cookie, go to login
  // (every page still checks the session itself; this only saves a round trip).
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const open = ["/admin/login", "/admin/setup", "/admin/invite"].some((p) => pathname === p || pathname.startsWith(`${p}/`));
    if (!open && !request.cookies.has("nanudi_admin")) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  if (pathname === "/es" || pathname.startsWith("/es/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
  }
  if (pathname === "/en" || pathname.startsWith("/en/")) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = `/es${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Skip the API, Next's own files and anything with a file extension (images, icons).
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
