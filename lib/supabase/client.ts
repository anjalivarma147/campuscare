"use client";

import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "@/types/database";

/**
 * Browser Supabase client — publishable key only.
 *
 * Purpose: strictly for Supabase Auth calls made from the browser
 * (signUp, signIn, updateUser) and the Realtime notification channel.
 * Both are protected by RLS / auth on the Supabase side.
 *
 * Rules: never fetch protected business data through this client from
 * Client Components — pass data down from Server Components instead
 * (Rules.md §8.4). The secret key must never appear here.
 */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. " +
        "Copy .env.example to .env.local and fill in your Supabase project values."
    );
  }

  return createBrowserClient<Database>(url, publishableKey);
}
