"use server"

import { randomUUID } from "node:crypto"

import { ActionError, adminAction } from "@/lib/admin/action"
import { nextSortOrder, saveSortOrder } from "@/lib/admin/reorder"
import { idSchema, reorderSchema, toggleSchema } from "@/lib/schemas/fields"
import { BUILT_IN_TEMPLATE_KEYS, templateSchema } from "@/lib/schemas/settings"

const revalidate = ["/admin/settings"]

export async function saveTemplate(input: unknown) {
  return adminAction(
    templateSchema,
    input,
    async ({ id, ...template }, { supabase }) => {
      if (id) {
        await supabase.from("message_templates").update(template).eq("id", id).select("id").single().throwOnError()
        return
      }
      const sort_order = await nextSortOrder(supabase, "message_templates")
      const key = `custom_${randomUUID().replaceAll("-", "")}`
      await supabase.from("message_templates").insert({ ...template, key, sort_order }).throwOnError()
    },
    { revalidate }
  )
}

export async function setTemplateActive(input: unknown) {
  return adminAction(
    toggleSchema,
    input,
    async ({ id, active }, { supabase }) => {
      await supabase.from("message_templates").update({ is_active: active }).eq("id", id).select("id").single().throwOnError()
    },
    { revalidate }
  )
}

export async function reorderTemplates(input: unknown) {
  return adminAction(
    reorderSchema,
    input,
    ({ ids }, { supabase }) => saveSortOrder(supabase, "message_templates", ids),
    { revalidate }
  )
}

export async function deleteTemplate(input: unknown) {
  return adminAction(
    idSchema,
    input,
    async ({ id }, { supabase }) => {
      const { data } = await supabase.from("message_templates").select("key").eq("id", id).single().throwOnError()
      if (BUILT_IN_TEMPLATE_KEYS.includes(data.key)) {
        throw new ActionError("هذا قالب أساسي. أوقفيه بدلاً من حذفه.")
      }
      await supabase.from("message_templates").delete().eq("id", id).throwOnError()
    },
    { revalidate }
  )
}
