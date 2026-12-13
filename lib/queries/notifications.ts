import "server-only"

import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/types/database"

export type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"]

export async function getNotifications(userId: string, limit = 20) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit)

  if (error) throw new Error("Could not load notifications")
  return data as NotificationRow[]
}
