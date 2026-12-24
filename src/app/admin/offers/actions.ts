"use server"

import { ActionError, adminAction, type AdminContext } from "@/lib/admin/action"
import { announcementSchema } from "@/lib/schemas/announcements"
import { idSchema, toggleSchema } from "@/lib/schemas/fields"
import { windowInstants } from "@/lib/schemas/offer-window"
import { couponSchema, promotionSchema } from "@/lib/schemas/offers"

// Under CATALOG_SECTIONS (lib/admin/action.ts): every change here expires the public catalog.
const revalidate = ["/admin/offers"]

type Client = AdminContext["supabase"]

// The browser chose the id: a clash is a repeated submit of something already saved.
const isRepeat = (error: { code?: string; message: string } | null, table: string) =>
  error?.code === "23505" && error.message.includes(`${table}_pkey`)

// ---------------------------------------------------------------------------------------------
// Announcements
// ---------------------------------------------------------------------------------------------
export async function saveAnnouncement(input: unknown) {
  return adminAction(
    announcementSchema,
    input,
    async ({ id, is_new, message, link, ...window }, { supabase }) => {
      const row = { message, ...link, ...windowInstants(window) }
      if (is_new) {
        const { error } = await supabase.from("announcements").insert({ id, ...row })
        if (error && !isRepeat(error, "announcements")) throw error
      } else {
        await supabase.from("announcements").update(row).eq("id", id).select("id").single().throwOnError()
      }
      return { id }
    },
    { revalidate }
  )
}

export async function setAnnouncementActive(input: unknown) {
  return adminAction(
    toggleSchema,
    input,
    async ({ id, active }, { supabase }) => {
      await supabase.from("announcements").update({ is_active: active }).eq("id", id).select("id").single().throwOnError()
    },
    { revalidate }
  )
}

export async function deleteAnnouncement(input: unknown) {
  return adminAction(
    idSchema,
    input,
    async ({ id }, { supabase }) => {
      await supabase.from("announcements").delete().eq("id", id).throwOnError()
    },
    { revalidate }
  )
}

// «نشر إعلان بهذا العرض»: the ribbon starts and ends with the offer and carries its id, so a
// repeated submit publishes once and an edited offer rewrites its ribbon. The offer is already
// saved: a failure here is only reported.
async function announceOffer(
  supabase: Client,
  id: string,
  message: string | null,
  window: Parameters<typeof windowInstants>[0]
): Promise<boolean> {
  if (!message) return false
  const { error } = await supabase
    .from("announcements")
    .upsert({
      id,
      message: message.trim(),
      link_kind: "offers",
      link_id: null,
      is_active: true,
      ...windowInstants(window),
    })
  if (!error) return true
  console.error("offer announcement failed", error.code, error.message)
  return false
}

// The ribbon published with an offer must not outlive it. Nothing happens when there is none.
async function stopRibbon(supabase: Client, id: string) {
  await supabase.from("announcements").update({ is_active: false }).eq("id", id).throwOnError()
}

// After an edit: the ribbon keeps the offer's dates. Its text may name the old amount or code, so it
// stops when those changed, unless it is being published again. Returns whether it stopped.
async function followOffer(
  supabase: Client,
  id: string,
  window: Parameters<typeof windowInstants>[0],
  outdated: boolean
): Promise<boolean> {
  const { data } = await supabase
    .from("announcements")
    .update({ ...windowInstants(window), ...(outdated ? { is_active: false } : {}) })
    .eq("id", id)
    .eq("is_active", true)
    .select("id")
    .throwOnError()
  return outdated && data.length > 0
}

// ---------------------------------------------------------------------------------------------
// Discounts
// ---------------------------------------------------------------------------------------------
async function writePromotionProducts(supabase: Client, promotionId: string, productIds: string[]) {
  if (productIds.length) {
    await supabase
      .from("promotion_products")
      .upsert(productIds.map((product_id) => ({ promotion_id: promotionId, product_id })))
      .throwOnError()
  }
  let removal = supabase.from("promotion_products").delete().eq("promotion_id", promotionId)
  if (productIds.length) removal = removal.not("product_id", "in", `(${productIds.join(",")})`)
  await removal.throwOnError()
}

export async function savePromotion(input: unknown) {
  return adminAction(
    promotionSchema,
    input,
    async (data, { supabase }) => {
      const { id, is_new, product_ids, name, kind, value, scope, category_id, announce, announce_message, ...window } = data

      if (product_ids.length) {
        const { data: products } = await supabase
          .from("products")
          .select("id, base_price, is_custom_quote")
          .in("id", product_ids)
          .throwOnError()
        if (products.length !== product_ids.length || products.some((product) => product.is_custom_quote)) {
          throw new ActionError("تغيّر أحد المنتجات المختارة. حدّثي الصفحة ثم اختاريها من جديد.")
        }
        if (kind === "fixed_price" && products.some((product) => product.base_price <= value)) {
          const message = "السعر الجديد ليس أقل من سعر كل المنتجات المختارة."
          throw new ActionError(message, { value: message })
        }
      }

      const row = { name, kind, value, scope, category_id, ...windowInstants(window) }
      let stopped = false
      if (is_new) {
        // Off until its products are saved, so no customer sees half a discount.
        const { error } = await supabase.from("promotions").insert({ id, ...row, is_active: false })
        if (error && !isRepeat(error, "promotions")) throw error
        try {
          await writePromotionProducts(supabase, id, product_ids)
          await supabase.from("promotions").update({ is_active: true }).eq("id", id).throwOnError()
        } catch (failure) {
          await supabase.from("promotions").delete().eq("id", id)
          throw failure
        }
      } else {
        const { data: old } = await supabase
          .from("promotions")
          .select("kind, value")
          .eq("id", id)
          .single()
          .throwOnError()
        await supabase.from("promotions").update(row).eq("id", id).select("id").single().throwOnError()
        await writePromotionProducts(supabase, id, product_ids)
        stopped = await followOffer(supabase, id, window, !announce && (old.kind !== kind || old.value !== value))
      }
      return { announced: announce ? await announceOffer(supabase, id, announce_message, window) : null, stopped }
    },
    { revalidate }
  )
}

export async function setPromotionActive(input: unknown) {
  return adminAction(
    toggleSchema,
    input,
    async ({ id, active }, { supabase }) => {
      if (!active) await stopRibbon(supabase, id)
      await supabase.from("promotions").update({ is_active: active }).eq("id", id).select("id").single().throwOnError()
    },
    { revalidate }
  )
}

// Past orders keep their own copy of the price and the discount's name.
export async function deletePromotion(input: unknown) {
  return adminAction(
    idSchema,
    input,
    async ({ id }, { supabase }) => {
      await stopRibbon(supabase, id)
      await supabase.from("promotions").delete().eq("id", id).throwOnError()
    },
    { revalidate }
  )
}

// ---------------------------------------------------------------------------------------------
// Coupon codes
// ---------------------------------------------------------------------------------------------
export async function saveCoupon(input: unknown) {
  return adminAction(
    couponSchema,
    input,
    async (data, { supabase }) => {
      const { id, is_new, code, kind, value, min_subtotal, max_uses, once_per_phone, announce, announce_message, ...window } = data
      const row = { code, kind, value, min_subtotal, max_uses, once_per_phone, ...windowInstants(window) }
      const { data: old } = is_new
        ? { data: null }
        : await supabase.from("coupons").select("code, kind, value").eq("id", id).single().throwOnError()
      const { error } = is_new
        ? await supabase.from("coupons").insert({ id, ...row })
        : await supabase.from("coupons").update(row).eq("id", id).select("id").single()
      if (error && !(is_new && isRepeat(error, "coupons"))) {
        if (error.code === "23505") {
          const message = "هذا الكود مستعمل من قبل. اختاري كوداً آخر."
          throw new ActionError(message, { code: message })
        }
        throw error
      }
      const changed = !!old && (old.code !== code || old.kind !== kind || old.value !== value)
      const stopped = old !== null && (await followOffer(supabase, id, window, !announce && changed))
      return { announced: announce ? await announceOffer(supabase, id, announce_message, window) : null, stopped }
    },
    { revalidate }
  )
}

export async function setCouponActive(input: unknown) {
  return adminAction(
    toggleSchema,
    input,
    async ({ id, active }, { supabase }) => {
      if (!active) await stopRibbon(supabase, id)
      await supabase.from("coupons").update({ is_active: active }).eq("id", id).select("id").single().throwOnError()
    },
    { revalidate }
  )
}

// Only a code no order carries can go: its uses are counted from the orders.
export async function deleteCoupon(input: unknown) {
  return adminAction(
    idSchema,
    input,
    async ({ id }, { supabase }) => {
      const { count } = await supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("coupon_id", id)
        .throwOnError()
      if (count) throw new ActionError("استُعمل هذا الكود في طلبيات. أوقفيه بدلاً من حذفه.")
      await stopRibbon(supabase, id)
      await supabase.from("coupons").delete().eq("id", id).throwOnError()
    },
    { revalidate }
  )
}
