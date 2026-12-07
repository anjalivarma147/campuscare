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
  const parsed = profileSchema.safeParse({
    fullName: formData.get("fullName"),
    department: formData.get("department") ?? "",
    rollNo: formData.get("rollNo") ?? "",
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your details and try again." }
  }

  const supabase = await createClient()
  const avatar = formData.get("avatar")
  let avatarPath = user.avatarPath

  if (avatar instanceof File && avatar.size > 0) {
    const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[
      avatar.type
    ]
    if (!extension || avatar.size > 2 * 1024 * 1024) {
      return { error: "Choose a JPG, PNG or WebP photo under 2 MB." }
    }
    // Ownership is enforced by the storage policy on the user-id folder prefix;
    // the uploaded name is never derived from the client-supplied filename.
    const path = `${user.id}/avatar-${crypto.randomUUID()}.${extension}`
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(path, avatar, { contentType: avatar.type, upsert: false })
    if (uploadError) return { error: "Your photo could not be saved. Try again." }
    avatarPath = path
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      department: parsed.data.department || null,
      roll_no: parsed.data.rollNo || null,
      avatar_path: avatarPath,
    })
    .eq("id", user.id)

  if (error) {
    // profiles.roll_no is UNIQUE — a clash is the one failure the user can fix.
    if (error.code === "23505") {
      return { error: "That enrollment number is already registered." }
    }
    return { error: "Your details could not be saved. Try again." }
  }

  revalidatePath("/settings")
  revalidatePath("/admin/settings")
  revalidatePath("/dashboard")
  revalidatePath("/admin")
  return { message: "Your profile was updated." }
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
