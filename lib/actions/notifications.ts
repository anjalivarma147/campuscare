"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/lib/dal"
import { createClient } from "@/lib/supabase/server"

export async function markNotificationRead(id: string): Promise<void> {
  const user = await requireUser()
  if (!/^[0-9a-f-]{36}$/i.test(id)) return

  const supabase = await createClient()
  await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", id)
    .eq("user_id", user.id) // RLS also enforces ownership
}

export async function markAllNotificationsRead(): Promise<void> {
  const user = await requireUser()
  const supabase = await createClient()

  await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", user.id)
    .eq("is_read", false)

  revalidatePath("/notifications")
}
