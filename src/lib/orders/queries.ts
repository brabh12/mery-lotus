// Reads for the admin order screens. All run with the signed-in admin's client (RLS applies).
// A failed query throws: the admin error screen offers a retry.
import "server-only"

import { bestPromotion } from "@/lib/admin/offers/price"
import type { requireAdmin } from "@/lib/auth/admin"
import type { Json } from "@/lib/database.types"
import { shopToday } from "@/lib/format-date"
import { PAGE_SIZE, type OrderFilters } from "@/lib/orders/filters"
import { buildHistory } from "@/lib/orders/history"
import type {
  CatalogChoices,
  DeliveryChoices,
  MessageTemplate,
  OptionSnapshot,
  OrderDetail,
  OrderList,
} from "@/lib/orders/types"
import { UPLOAD_BUCKET } from "@/lib/uploads"

type Client = Awaited<ReturnType<typeof requireAdmin>>["supabase"]

function check<T>(result: { data: T; error: { message: string } | null }, what: string) {
  if (result.error) {
    console.error(`${what} failed`, result.error.message)
    throw new Error(`${what} failed`)
  }
  return result.data as NonNullable<T>
}

export async function listOrders(supabase: Client, filters: OrderFilters): Promise<OrderList> {
  const result = await supabase.rpc("admin_list_orders", {
    p_status: filters.status ?? undefined,
    p_search: filters.q.trim() || undefined,
    p_from: filters.from || undefined,
    p_to: filters.to || undefined,
    p_date_field: filters.dateField,
    p_category_id: filters.category || undefined,
    p_wedding: filters.wedding,
    p_overdue: filters.overdue,
    p_limit: PAGE_SIZE,
    p_offset: (filters.page - 1) * PAGE_SIZE,
  })
  return check<Json>(result, "admin_list_orders") as unknown as OrderList
}

export async function listCategories(supabase: Client) {
  const result = await supabase.from("categories").select("id, name").order("sort_order").order("name")
  return check(result, "categories")
}

export async function loadCatalogChoices(supabase: Client): Promise<CatalogChoices> {
  const now = new Date().toISOString()
  const [categories, products, options, promotions] = await Promise.all([
    listCategories(supabase),
    supabase
      .from("products")
      .select("id, name, category_id, base_price, is_custom_quote, is_wedding, is_active, is_bundle")
      .order("sort_order")
      .order("name"),
    supabase
      .from("product_options")
      .select("id, product_id, group_name, name, price_delta, is_active")
      .order("sort_order")
      .order("name"),
    supabase
      .from("promotions")
      .select("name, kind, value, scope, category_id, ends_at, promotion_products(product_id)")
      .eq("is_active", true)
      .lte("starts_at", now)
      .or(`ends_at.is.null,ends_at.gt.${now}`),
  ])
  const running = check(promotions, "promotions").map(({ promotion_products, ...promotion }) => ({
    ...promotion,
    product_ids: promotion_products.map((row) => row.product_id),
  }))
  const allOptions = check(options, "product_options")
  return {
    categories,
    products: check(products, "products").map((product) => ({
      ...product,
      promotion: bestPromotion(product, running),
      options: allOptions.filter((option) => option.product_id === product.id),
    })),
  }
}

export async function loadDeliveryChoices(supabase: Client): Promise<DeliveryChoices> {
  const [wilayas, companies] = await Promise.all([
    supabase.from("wilayas").select("code, name_ar").order("code"),
    supabase
      .from("delivery_companies")
      .select("id, name, is_default, is_active")
      .order("sort_order")
      .order("name"),
  ])
  return {
    wilayas: check(wilayas, "wilayas").map((w) => ({ code: w.code, name: w.name_ar })),
    companies: check(companies, "delivery_companies"),
  }
}

export async function loadTemplates(supabase: Client): Promise<MessageTemplate[]> {
  const result = await supabase
    .from("message_templates")
    .select("id, name, body")
    .eq("is_active", true)
    .order("sort_order")
  return check(result, "message_templates")
}

// null: no order with this id.
export async function loadOrderDetail(
  supabase: Client,
  id: string,
  delivery: DeliveryChoices
): Promise<OrderDetail | null> {
  const found = await supabase.from("orders").select("*").eq("id", id).maybeSingle()
  if (found.error) check(found, "orders")
  const order = found.data
  if (!order) return null

  const [items, payments, attachments, events, balance, customer, admins, reviews] = await Promise.all([
    supabase
      .from("order_items")
      .select("*")
      .eq("order_id", id)
      .order("sort_order")
      .order("created_at"),
    supabase.from("payments").select("*").eq("order_id", id).order("received_at", { ascending: false }),
    supabase.from("order_attachments").select("*").eq("order_id", id).order("created_at"),
    supabase.from("order_events").select("*").eq("order_id", id).order("id"),
    supabase.from("order_balances").select("*").eq("order_id", id).single(),
    order.customer_id
      ? supabase.from("customers").select("is_blacklisted").eq("id", order.customer_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from("admins").select("user_id, display_name"),
    supabase.from("reviews").select("id", { count: "exact", head: true }).eq("order_id", id),
  ])
  if (reviews.error) check(reviews, "reviews")

  const eventRows = check(events, "order_events")
  if (customer.error) check(customer, "customers") // a missed blacklist badge must not go unnoticed

  // Commune names for the order and for any commune mentioned in its history.
  const communeIds = new Set<number>()
  if (order.commune_id) communeIds.add(order.commune_id)
  for (const event of eventRows) {
    for (const side of [event.old, event.new]) {
      const value = side && typeof side === "object" && !Array.isArray(side) ? side.commune_id : null
      if (typeof value === "number") communeIds.add(value)
    }
  }
  const communes = communeIds.size
    ? check(
        await supabase.from("communes").select("id, name_ar").in("id", [...communeIds]),
        "communes"
      )
    : []

  const files = check(attachments, "order_attachments")
  let urls = new Map<string, string>()
  if (files.length) {
    // A failure here hides the previews, not the order.
    const signed = await supabase.storage
      .from(UPLOAD_BUCKET)
      .createSignedUrls(
        files.map((file) => file.storage_path),
        60 * 60
      )
    if (signed.error) console.error("createSignedUrls failed", signed.error.message)
    else {
      urls = new Map(
        signed.data.flatMap((entry) =>
          entry.path && entry.signedUrl ? [[entry.path, entry.signedUrl] as const] : []
        )
      )
    }
  }

  const money = check(balance, "order_balances")
  const names = {
    admins: new Map(
      check(admins, "admins").map((a) => [a.user_id, a.display_name?.trim() || "الإدارة"])
    ),
    wilayas: new Map(delivery.wilayas.map((w) => [w.code, w.name])),
    communes: new Map(communes.map((c) => [c.id, c.name_ar])),
    companies: new Map(delivery.companies.map((c) => [c.id, c.name])),
  }

  return {
    today: shopToday(),
    order,
    items: check(items, "order_items").map((item) => ({
      ...item,
      options_snapshot: Array.isArray(item.options_snapshot)
        ? (item.options_snapshot as unknown as OptionSnapshot[])
        : [],
    })),
    payments: check(payments, "payments"),
    attachments: files.map((file) => ({
      id: file.id,
      kind: file.kind,
      path: file.storage_path,
      url: urls.get(file.storage_path) ?? null,
      created_at: file.created_at,
    })),
    history: buildHistory(eventRows, names),
    paid: money.paid_net ?? 0,
    balance: money.balance ?? 0,
    overpaid: money.overpaid ?? 0,
    reviewCount: reviews.count ?? 0,
    isBlacklisted: customer.data?.is_blacklisted ?? false,
    wilayaName: order.wilaya_code ? (names.wilayas.get(order.wilaya_code) ?? null) : null,
    communeName: order.commune_id ? (names.communes.get(order.commune_id) ?? null) : null,
    companyName: order.delivery_company_id
      ? (names.companies.get(order.delivery_company_id) ?? null)
      : null,
  }
}
