"use server"

import { ActionError, adminAction, type AdminContext } from "@/lib/admin/action"
import {
  addCommunesSchema,
  communeIdSchema,
  communeSchema,
  communeToggleSchema,
  wilayaCodeSchema,
  wilayaSchema,
  wilayaToggleSchema,
} from "@/lib/schemas/settings"

const revalidate = ["/admin/settings"]

export async function saveWilaya(input: unknown) {
  return adminAction(
    wilayaSchema,
    input,
    async ({ isNew, code, ...names }, { supabase }) => {
      if (isNew) {
        await supabase.from("wilayas").insert({ code, ...names }).throwOnError()
        return
      }
      await supabase.from("wilayas").update(names).eq("code", code).select("code").single().throwOnError()
    },
    { revalidate, dbMessages: { "23505": "رقم هذه الولاية مستعمل." } }
  )
}

export async function setWilayaActive(input: unknown) {
  return adminAction(
    wilayaToggleSchema,
    input,
    async ({ code, active }, { supabase }) => {
      await supabase.from("wilayas").update({ is_active: active }).eq("code", code).select("code").single().throwOnError()
    },
    { revalidate }
  )
}

// Deleting would blank the place on past orders, so a used place is only switched off.
async function assertNoOrders(
  supabase: AdminContext["supabase"],
  column: "wilaya_code" | "commune_id",
  value: number,
  message: string
) {
  const orders = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq(column, value)
    .throwOnError()
  if (orders.count) throw new ActionError(message)
}

export async function deleteWilaya(input: unknown) {
  return adminAction(
    wilayaCodeSchema,
    input,
    async ({ code }, { supabase }) => {
      await assertNoOrders(supabase, "wilaya_code", code, "هذه الولاية مذكورة في طلبيات. أوقفيها بدلاً من حذفها.")
      await supabase.from("wilayas").delete().eq("code", code).throwOnError()
    },
    { revalidate, dbMessages: { "23503": "احذفي بلديات هذه الولاية أولاً، أو أوقفي الولاية." } }
  )
}

export async function addCommunes(input: unknown) {
  return adminAction(
    addCommunesSchema,
    input,
    async ({ wilaya_code, names }, { supabase }) => {
      // Names already listed for this wilaya are skipped.
      const { data } = await supabase
        .from("communes")
        .upsert(
          names.map((name_ar) => ({ wilaya_code, name_ar })),
          { onConflict: "wilaya_code,name_ar", ignoreDuplicates: true }
        )
        .select("id")
        .throwOnError()
      return { added: data.length, skipped: names.length - data.length }
    },
    { revalidate }
  )
}

export async function saveCommune(input: unknown) {
  return adminAction(
    communeSchema,
    input,
    async ({ id, ...names }, { supabase }) => {
      await supabase.from("communes").update(names).eq("id", id).select("id").single().throwOnError()
    },
    { revalidate, dbMessages: { "23505": "هذه البلدية موجودة في الولاية." } }
  )
}

export async function setCommuneActive(input: unknown) {
  return adminAction(
    communeToggleSchema,
    input,
    async ({ id, active }, { supabase }) => {
      await supabase.from("communes").update({ is_active: active }).eq("id", id).select("id").single().throwOnError()
    },
    { revalidate }
  )
}

export async function deleteCommune(input: unknown) {
  return adminAction(
    communeIdSchema,
    input,
    async ({ id }, { supabase }) => {
      await assertNoOrders(supabase, "commune_id", id, "هذه البلدية مذكورة في طلبيات. أوقفيها بدلاً من حذفها.")
      await supabase.from("communes").delete().eq("id", id).throwOnError()
    },
    { revalidate }
  )
}
