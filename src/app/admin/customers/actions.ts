"use server"

// Customer notes and blacklist. Neither touches money, so nothing is written to order_events.
import { adminAction } from "@/lib/admin/action"
import { blockCustomerSchema, customerNotesSchema } from "@/lib/schemas/customers"
import { idSchema } from "@/lib/schemas/fields"

const revalidate = ["/admin/customers"]

export async function saveCustomerNotes(input: unknown) {
  return adminAction(
    customerNotesSchema,
    input,
    async ({ id, notes }, { supabase }) => {
      await supabase.from("customers").update({ notes }).eq("id", id).select("id").single().throwOnError()
    },
    { revalidate }
  )
}

// The order form refuses a blacklisted phone politely; the admin can still add an order by hand.
export async function blockCustomer(input: unknown) {
  return adminAction(
    blockCustomerSchema,
    input,
    async ({ id, reason }, { supabase }) => {
      await supabase
        .from("customers")
        .update({ is_blacklisted: true, blacklist_reason: reason })
        .eq("id", id)
        .select("id")
        .single()
        .throwOnError()
    },
    { revalidate }
  )
}

export async function unblockCustomer(input: unknown) {
  return adminAction(
    idSchema,
    input,
    async ({ id }, { supabase }) => {
      await supabase
        .from("customers")
        .update({ is_blacklisted: false, blacklist_reason: null })
        .eq("id", id)
        .select("id")
        .single()
        .throwOnError()
    },
    { revalidate }
  )
}
