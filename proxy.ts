import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

/**
 * Next 16 route guard + session refresh (`proxy.ts`, not `middleware.ts`).
 *
 * Two jobs (Architecture.md §18, ADR-5):
 *
 * 1. **Session refresh** — when an auth cookie is present, load it through
 *    `supabase.auth.getSession()`. That refreshes an expired access token and
 *    the cookie adapter writes the rotated cookies onto the response — the
 *    only place in Next.js that can persist a renewed session (Server
 *    Components cannot save cookies). A stale or revoked cookie is cleared
 *    here instead of being trusted forever, which is what previously made a
 *    dead session ping-pong between /login and /dashboard forever.
 *
 * 2. **Optimistic redirects** — protected prefixes require *some* session.
 *    Authorization (role, is_active, server-verified identity) still happens
 *    in lib/dal.ts on every page and action; RLS is the final layer.
 */
const PROTECTED = [
  "/dashboard",
  "/complaints",
  "/notifications",
  "/settings",
  "/admin",
] as const

const isAuthCookie = (name: string) =>
  name.startsWith("sb-") && name.includes("-auth-token")

/** Cookies written during the refresh must survive a redirect response. */
function redirectWithCookies(to: URL, from: NextResponse): NextResponse {
  const response = NextResponse.redirect(to)
  for (const cookie of from.cookies.getAll()) response.cookies.set(cookie)
  return response
}

/**
 * Loads (and, if needed, refreshes) the Supabase session for this request.
 * Returns the response carrying any rotated/cleared cookies plus whether a
 * usable session exists.
 */
async function refreshSession(
  request: NextRequest
): Promise<{ response: NextResponse; hasSession: boolean }> {
  // Reassigned by the cookie adapter whenever the SDK writes cookies.
  let response = NextResponse.next({ request })

  const hasAuthCookie = request.cookies
    .getAll()
    .some((cookie) => isAuthCookie(cookie.name))
  if (!hasAuthCookie) return { response, hasSession: false }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !publishableKey) {
    // Misconfigured env: behave like an anonymous visitor. Server code in
    // lib/supabase/server.ts raises the descriptive error on first use.
    return { response, hasSession: false }
  }

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        // Mirror writes onto the request so downstream Server Components see
        // the rotated session, then rebuild the response to carry them out.
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        )
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        )
      },
    },
  })

  // getSession() does no network I/O while the access token is valid, refreshes
  // it when expired, and clears it when the refresh token is dead.
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    // Stale, forged or revoked cookie: expire it so no later request loops.
    for (const cookie of request.cookies.getAll()) {
      if (isAuthCookie(cookie.name)) {
        response.cookies.set(cookie.name, "", { path: "/", maxAge: 0 })
      }
    }
    return { response, hasSession: false }
  }

  return { response, hasSession: true }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const { response, hasSession } = await refreshSession(request)

  const isProtected = PROTECTED.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  )

  if (isProtected && !hasSession) {
    const login = new URL("/login", request.url)
    login.searchParams.set("next", pathname)
    return redirectWithCookies(login, response)
  }

  // Deliberately NO redirect for signed-in visitors of /login or /register:
  // judging that from cookie presence alone ping-ponged stale sessions
  // between /login and /dashboard forever. The login form renders for
  // everyone; loginAction decides where a real session lands.
  return response
}

export const config = {
  matcher: [
    // Skip static assets — the refresh path only matters for pages, RSC
    // requests and Server Action POSTs (all extensionless paths here).
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|css|js|map|woff2?|txt)$).*)",
  ],
}
