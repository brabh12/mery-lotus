"use server"

import { adminAction, type AdminContext } from "@/lib/admin/action"
import { assertUploaded, createSignedUpload, removeFiles } from "@/lib/admin/storage"
import type { TablesUpdate } from "@/lib/database.types"
import {
  depositSchema,
  emptySchema,
  identitySchema,
  intakeChannelSchema,
  intakeSchema,
  logoSchema,
  logoUploadSchema,
  ordersOpenSchema,
  paymentSchema,
} from "@/lib/schemas/settings"

// The settings row. New rules apply to new orders only: create_order reads them at order time.
const revalidate = ["/admin/settings"]
const LOGO_FOLDER = "branding"

async function updateSettings(supabase: AdminContext["supabase"], change: TablesUpdate<"settings">) {
  await supabase.from("settings").update(change).eq("id", true).select("id").single().throwOnError()
}

export async function saveIdentity(input: unknown) {
  return adminAction(identitySchema, input, (data, { supabase }) => updateSettings(supabase, data), { revalidate })
}

export async function saveDeposit(input: unknown) {
  return adminAction(depositSchema, input, (data, { supabase }) => updateSettings(supabase, data), { revalidate })
}

export async function savePayment(input: unknown) {
  return adminAction(paymentSchema, input, (data, { supabase }) => updateSettings(supabase, data), { revalidate })
}

export async function saveIntake(input: unknown) {
  return adminAction(intakeSchema, input, (data, { supabase }) => updateSettings(supabase, data), { revalidate })
}

export async function setOrdersOpen(input: unknown) {
  return adminAction(
    ordersOpenSchema,
    input,
    ({ open }, { supabase }) => updateSettings(supabase, { orders_open: open }),
    { revalidate }
  )
}

// The catalog and photo requests: the database refuses to switch both off (settings_intake_channel).
export async function setIntakeChannel(input: unknown) {
  return adminAction(
    intakeChannelSchema,
    input,
    ({ channel, on }, { supabase }) =>
      updateSettings(
        supabase,
        channel === "catalog" ? { catalog_visible: on } : { photo_requests_enabled: on }
      ),
    {
      revalidate,
      dbMessages: {
        "23514": "يبقى أحدهما مفعّلاً على الأقل. لإيقاف الطلبيات مؤقتاً استعملي «استقبال الطلبيات من النموذج».",
      },
    }
  )
}

export async function createLogoUpload(input: unknown) {
  return adminAction(logoUploadSchema, input, ({ type }, { supabase }) =>
    createSignedUpload(supabase, "product-images", LOGO_FOLDER, type)
  )
}

// Stores the new logo (or none) and removes the file it replaces.
async function replaceLogo(supabase: AdminContext["supabase"], path: string | null) {
  const { data } = await supabase.from("settings").select("logo_path").single().throwOnError()
  await updateSettings(supabase, { logo_path: path })
  if (data.logo_path && data.logo_path !== path) {
    await removeFiles(supabase, "product-images", [data.logo_path])
  }
}

export async function setLogo(input: unknown) {
  return adminAction(
    logoSchema,
    input,
    async ({ path }, { supabase }) => {
      await assertUploaded(supabase, "product-images", LOGO_FOLDER, path)
      await replaceLogo(supabase, path)
    },
    { revalidate }
  )
}

export async function removeLogo() {
  return adminAction(emptySchema, {}, (_, { supabase }) => replaceLogo(supabase, null), { revalidate })
}
