"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/lib/dal"
import { createClient } from "@/lib/supabase/server"
import {
  passwordChangeSchema,
  profileSchema,
  type SettingsState,
} from "@/lib/validators/auth"

export async function updateProfileAction(
  _previous: SettingsState,
  formData: FormData
): Promise<SettingsState> {
  const user = await requireUser()
  const parsed = profileSchema.safeParse({ fullName: formData.get("fullName") })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your name and try again." }
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName })
    .eq("id", user.id)

  if (error) return { error: "Your name could not be saved. Try again." }

  revalidatePath("/dashboard")
  revalidatePath("/admin")
  return { message: "Your name was updated." }
}

export async function changePasswordAction(
  _previous: SettingsState,
  formData: FormData
): Promise<SettingsState> {
  const user = await requireUser()
  const parsed = passwordChangeSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the fields and try again." }
  }

  const supabase = await createClient()
  // Verify the current password server-side before allowing the change.
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  })
  if (verifyError) return { error: "Your current password is incorrect." }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  })
  if (error) return { error: "Your password could not be changed. Try again." }

  return { message: "Your password was changed." }
}
