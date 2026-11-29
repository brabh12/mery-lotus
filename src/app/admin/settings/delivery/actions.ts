"use server"

import { ActionError, adminAction, type AdminContext } from "@/lib/admin/action"
import { nextSortOrder } from "@/lib/admin/reorder"
import { idSchema } from "@/lib/schemas/fields"
import { companySchema, ratesSchema } from "@/lib/schemas/settings"

// Fees apply to new orders only: each order keeps its own delivery fee.
const revalidate = ["/admin/settings"]

export async function saveCompany(input: unknown) {
  return adminAction(
    companySchema,
    input,
    async ({ id, is_default, ...company }, { supabase }) => {
      // Saved first without taking the default: if this fails, the current default stays.
      const row = is_default ? company : { ...company, is_default }
      const query = id
        ? supabase.from("delivery_companies").update(row).eq("id", id)
        : supabase
            .from("delivery_companies")
            .insert({ ...row, sort_order: await nextSortOrder(supabase, "delivery_companies") })
      const { data } = await query.select("id").single().throwOnError()
      if (is_default) await makeDefault(supabase, data.id, company.name)
      return { id: data.id }
    },
    { revalidate, dbMessages: { "23505": "توجد شركة بهذا الاسم." } }
  )
}

// One statement moves the default (one default allowed), so the shop is never left without one.
// The old default comes first: the unique index is checked row by row, in this order.
async function makeDefault(supabase: AdminContext["supabase"], id: string, name: string) {
  const { data: others } = await supabase
    .from("delivery_companies")
    .select("id, name")
    .eq("is_default", true)
    .neq("id", id)
    .throwOnError()
  await supabase
    .from("delivery_companies")
    .upsert([...others.map((other) => ({ ...other, is_default: false })), { id, name, is_default: true }], {
      onConflict: "id",
    })
    .throwOnError()
}

// A company named on an order stays, so the order keeps showing who carried it.
export async function deleteCompany(input: unknown) {
  return adminAction(
    idSchema,
    input,
    async ({ id }, { supabase }) => {
      const orders = await supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("delivery_company_id", id)
        .throwOnError()
      if (orders.count) {
        throw new ActionError("هذه الشركة مذكورة في طلبيات. أوقفيها بدلاً من حذفها.")
      }
      await supabase.from("delivery_companies").delete().eq("id", id).throwOnError()
    },
    { revalidate }
  )
}

// One upsert statement: every listed rate is saved, or none.
export async function saveRates(input: unknown) {
  return adminAction(
    ratesSchema,
    input,
    async ({ companyId, rates }, { supabase }) => {
      await supabase
        .from("delivery_rates")
        .upsert(
          rates.map((rate) => ({ ...rate, company_id: companyId })),
          { onConflict: "company_id,wilaya_code" }
        )
        .throwOnError()
    },
    { revalidate }
  )
}
