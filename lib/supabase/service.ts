import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

/**
 * Service-role Supabase client — BYPASSES ROW LEVEL SECURITY.
 *
 * Purpose: the only client that may perform operations RLS deliberately
 * blocks (e.g. admin lookups by email). Keep its use to an absolute
 * minimum and list any new use in a pull request description.
 *
 * Security (Rules.md §8.1):
 *  - `import "server-only"` makes any attempt to import this from client
 *    code fail the build.
 *  - SUPABASE_SECRET_KEY must NEVER be prefixed with NEXT_PUBLIC_.
 *  - Never log values created by this client.
 */
export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY. " +
        "Copy .env.example to .env.local and fill in your Supabase project values."
    );
  }

  return createSupabaseClient<Database>(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
