import "server-only"

import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/types/database"

type ComplaintRow = Database["public"]["Tables"]["complaints"]["Row"]
type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"]

export type StudentDashboard = {
  open: number
  awaitingFeedback: number
  resolved: number
  recent: Array<
    Pick<ComplaintRow, "id" | "complaint_no" | "title" | "status" | "priority" | "created_at">
  >
  activity: Array<
    Pick<NotificationRow, "id" | "title" | "body" | "complaint_id" | "created_at" | "is_read">
  >
}

/**
 * PRD §9 / Design.md §26.1 — the student overview. Every query runs through
 * the user-session client: RLS limits rows to complaints and notifications
 * owned by `userId`, so a student can never see another student's activity.
 */
export async function getStudentDashboard(userId: string): Promise<StudentDashboard> {
  const supabase = await createClient()

  const [
    { count: openCount, error: openError },
    { count: resolvedCount, error: resolvedError },
    { data: terminal, error: terminalError },
    { data: recent, error: recentError },
    { data: activity, error: activityError },
  ] = await Promise.all([
    supabase
      .from("complaints")
      .select("id", { count: "exact", head: true })
      .eq("student_id", userId)
      .in("status", ["Submitted", "Under Review", "In Progress", "Reopened"]),
    supabase
      .from("complaints")
      .select("id", { count: "exact", head: true })
      .eq("student_id", userId)
      .eq("status", "Resolved"),
    supabase
      .from("complaints")
      .select("id")
      .eq("student_id", userId)
      .in("status", ["Resolved", "Rejected"]),
    supabase
      .from("complaints")
      .select("id, complaint_no, title, status, priority, created_at")
      .eq("student_id", userId)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("notifications")
      .select("id, title, body, complaint_id, created_at, is_read")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(4),
  ])

  if (openError || resolvedError || terminalError || recentError || activityError) {
    throw new Error("Could not load dashboard")
  }

  // "Awaiting your feedback" = terminal cases that have no feedback row yet.
  // Feedback is immutable and unique per complaint, so a simple id set is enough.
  const terminalIds = (terminal ?? []).map((row) => row.id)
  let ratedIds = new Set<string>()
  if (terminalIds.length > 0) {
    const { data: rated, error: ratedError } = await supabase
      .from("feedback")
      .select("complaint_id")
      .in("complaint_id", terminalIds)
    if (ratedError) throw new Error("Could not load dashboard")
    ratedIds = new Set((rated ?? []).map((row) => row.complaint_id))
  }

  return {
    open: openCount ?? 0,
    awaitingFeedback: terminalIds.filter((id) => !ratedIds.has(id)).length,
    resolved: resolvedCount ?? 0,
    recent: (recent ?? []) as StudentDashboard["recent"],
    activity: (activity ?? []) as StudentDashboard["activity"],
  }
}
