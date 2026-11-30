import { NextResponse, type NextRequest } from "next/server"

/**
 * Next 16 route guard (`proxy.ts`, not `middleware.ts`). Deliberately
 * optimistic: it only checks for the presence of a Supabase auth cookie and
 * does no database work (Architecture.md §18.5). Real authorization — role,
 * is_active, server-verified session — happens in lib/dal.ts on every page
 * and action.
 */
const PROTECTED = [
  "/dashboard",
  "/complaints",
  "/notifications",
  "/settings",
  "/admin",
] as const

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const hasSession = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token"))

  const isProtected = PROTECTED.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  )

  if (isProtected && !hasSession) {
    const login = new URL("/login", request.url)
    login.searchParams.set("next", pathname)
    return NextResponse.redirect(login)
  }

  // Signed-in users do not need the auth screens.
  if (hasSession && (pathname === "/login" || pathname === "/register")) {
    return NextResponse.redirect(new URL("/dashboard", request.url))
  }

  return NextResponse.next()
}

export const config = {
  // Skip Next internals and static files; keep every app route.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
}
