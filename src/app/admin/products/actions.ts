"use server"

import { randomUUID } from "node:crypto"

import { ActionError, adminAction, type AdminContext } from "@/lib/admin/action"
import { shownName } from "@/lib/admin/placeholder"
import { nextSortOrder, saveSortOrder } from "@/lib/admin/reorder"
import { assertUploaded, createSignedUpload, removeFiles } from "@/lib/admin/storage"
import { formatNumber } from "@/lib/format"
import {
  addImageSchema,
  categorySchema,
  imageUploadSchema,
  MAX_PRODUCT_IMAGES,
  productSchema,
  stockSchema,
} from "@/lib/schemas/catalog"
import { idSchema, parseWholeNumber, reorderSchema, toggleSchema } from "@/lib/schemas/fields"

// Prices saved here apply to new orders only: order lines keep their own snapshot.
const revalidate = ["/admin/products"]

// ---------------------------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------------------------
export async function saveCategory(input: unknown) {
  return adminAction(
    categorySchema,
    input,
    async ({ id, ...category }, { supabase }) => {
      if (id) {
        await supabase.from("categories").update(category).eq("id", id).select("id").single().throwOnError()
        return
      }
      const sort_order = await nextSortOrder(supabase, "categories")
      await supabase.from("categories").insert({ ...category, sort_order }).throwOnError()
    },
    { revalidate }
  )
}

export async function setCategoryActive(input: unknown) {
  return adminAction(
    toggleSchema,
    input,
    async ({ id, active }, { supabase }) => {
      await supabase.from("categories").update({ is_active: active }).eq("id", id).select("id").single().throwOnError()
    },
    { revalidate }
  )
}

export async function reorderCategories(input: unknown) {
  return adminAction(
    reorderSchema,
    input,
    ({ ids }, { supabase }) => saveSortOrder(supabase, "categories", ids),
    { revalidate }
  )
}

// Only an unused category can go: past sales are grouped by category in the finance screens.
export async function deleteCategory(input: unknown) {
  return adminAction(
    idSchema,
    input,
    async ({ id }, { supabase }) => {
      const [products, lines, promotions] = await Promise.all([
        supabase.from("products").select("id", { count: "exact", head: true }).eq("category_id", id).throwOnError(),
        supabase.from("order_items").select("id", { count: "exact", head: true }).eq("category_id", id).throwOnError(),
        supabase.from("promotions").select("id", { count: "exact", head: true }).eq("category_id", id).throwOnError(),
      ])
      if (products.count) {
        throw new ActionError("في هذه الفئة منتجات. انقليها إلى فئة أخرى أولاً.")
      }
      if (lines.count) {
        throw new ActionError("هذه الفئة مرتبطة بطلبيات سابقة. أوقفيها بدلاً من حذفها.")
      }
      if (promotions.count) {
        throw new ActionError("على هذه الفئة تخفيض. احذفيه من صفحة العروض أولاً.")
      }
      await supabase.from("categories").delete().eq("id", id).throwOnError()
    },
    { revalidate }
  )
}

// ---------------------------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------------------------
type OptionGroups = ReturnType<typeof productSchema.parse>["option_groups"]

// Makes the stored options match the form: upsert what is listed, delete the rest. Running it
// again after a partial failure gives the same result. Orders keep a copy of chosen options.
async function writeOptions(supabase: AdminContext["supabase"], productId: string, groups: OptionGroups) {
  const { data: existing } = await supabase
    .from("product_options")
    .select("id")
    .eq("product_id", productId)
    .throwOnError()
  const own = new Set(existing.map((row) => row.id))

  const rows = groups
    .flatMap((group) => group.options.map((option) => ({ group: group.name, option })))
    .map(({ group, option }, index) => ({
      // An id from another product is ignored: that row is never touched.
      id: option.option_id && own.has(option.option_id) ? option.option_id : randomUUID(),
      product_id: productId,
      group_name: group,
      name: option.name,
      price_delta: option.price_delta,
      is_active: option.is_active,
      sort_order: (index + 1) * 10,
    }))

  if (rows.length) await supabase.from("product_options").upsert(rows).throwOnError()

  let removal = supabase.from("product_options").delete().eq("product_id", productId)
  if (rows.length) removal = removal.not("id", "in", `(${rows.map((row) => row.id).join(",")})`)
  await removal.throwOnError()
}

type BundleItems = ReturnType<typeof productSchema.parse>["bundle_items"]

// Same idea for the contents of a bundle. The database empties a product that stops being one.
async function writeBundleItems(supabase: AdminContext["supabase"], bundleId: string, items: BundleItems) {
  const rows = items.map(({ product_id, qty }, index) => ({
    bundle_id: bundleId,
    product_id,
    qty,
    sort_order: (index + 1) * 10,
  }))
  await supabase.from("bundle_items").upsert(rows).throwOnError()
  await supabase
    .from("bundle_items")
    .delete()
    .eq("bundle_id", bundleId)
    .not("product_id", "in", `(${rows.map((row) => row.product_id).join(",")})`)
    .throwOnError()
}

const names = (rows: { name: string }[]) => rows.map((row) => `«${shownName(row.name)}»`).join("، ")

async function bundlesContaining(supabase: AdminContext["supabase"], productId: string) {
  const { data } = await supabase
    .from("bundle_items")
    .select("bundle:products!bundle_items_bundle_id_fkey(name)")
    .eq("product_id", productId)
    .throwOnError()
  return data.map((row) => row.bundle)
}

const STOCK_MOVED = (count: number | null) =>
  count === null
    ? "لم يعد لهذا المنتج عدد جاهز. حدّثي الصفحة."
    : `تغيّر العدد من مكان آخر وصار ${formatNumber(count)}. تحققي منه ثم أعيدي المحاولة.`

// `stock_was` hands the new count to the form, so that trying again compares with it.
function stockMoved(count: number | null) {
  const message = STOCK_MOVED(count)
  return new ActionError(message, { stock_qty: message, ...(count === null ? {} : { stock_was: String(count) }) })
}

export async function saveProduct(input: unknown) {
  return adminAction(
    productSchema,
    input,
    async (
      { id, option_groups, is_custom_quote, base_price, is_active, has_stock, stock_qty, stock_was, bundle_items, ...fields },
      { supabase }
    ) => {
      const is_bundle = fields.is_bundle && !is_custom_quote
      const stock = has_stock && !is_custom_quote ? parseWholeNumber(stock_qty) : null
      const product = {
        ...fields,
        is_custom_quote,
        is_bundle,
        is_wedding: fields.is_wedding && !is_bundle,
        base_price: is_custom_quote ? 0 : base_price,
      }

      if (is_bundle) {
        const { data: contents } = await supabase
          .from("products")
          .select("id, name, is_bundle, is_custom_quote")
          .in("id", bundle_items.map((item) => item.product_id))
          .throwOnError()
        const refused = contents.filter((row) => row.is_bundle || row.is_custom_quote || row.id === id)
        if (refused.length || contents.length !== new Set(bundle_items.map((item) => item.product_id)).size) {
          const message = refused.length
            ? `لا يمكن وضع ${names(refused)} في العلبة: علبة أخرى أو منتج سعره حسب الطلب.`
            : "أحد منتجات العلبة لم يعد موجوداً. احذفيه من العلبة."
          throw new ActionError(message, { bundle_items: message })
        }
      }

      if (!id) {
        const sort_order = await nextSortOrder(supabase, "products", {
          column: "category_id",
          value: product.category_id,
        })
        // Hidden until its options are saved, so a customer never sees half a product.
        const { data } = await supabase
          .from("products")
          .insert({ ...product, stock_qty: stock, sort_order, is_active: false })
          .select("id")
          .single()
          .throwOnError()
        try {
          await writeOptions(supabase, data.id, option_groups)
          if (is_bundle) await writeBundleItems(supabase, data.id, bundle_items)
          if (is_active) {
            await supabase.from("products").update({ is_active }).eq("id", data.id).throwOnError()
          }
        } catch (error) {
          // Undo, so that saving again does not create a second copy.
          await supabase.from("products").delete().eq("id", data.id)
          throw error
        }
        return { id: data.id }
      }

      const { data: current } = await supabase
        .from("products")
        .select("category_id, stock_qty")
        .eq("id", id)
        .single()
        .throwOnError()
      if (is_bundle || is_custom_quote) {
        const bundles = await bundlesContaining(supabase, id)
        if (bundles.length) {
          throw new ActionError(`هذا المنتج موجود في ${names(bundles)}. أخرجيه منها أولاً.`)
        }
      }
      const stockChanged = stock !== stock_was
      if (stockChanged && current.stock_qty !== stock_was) {
        throw stockMoved(current.stock_qty)
      }
      const moved = current.category_id !== product.category_id
      const position = moved
        ? {
            sort_order: await nextSortOrder(supabase, "products", {
              column: "category_id",
              value: product.category_id,
            }),
          }
        : {}

      await writeOptions(supabase, id, option_groups)
      // Last: updated_at marks the save as complete.
      await supabase
        .from("products")
        .update({ ...product, ...position, is_active })
        .eq("id", id)
        .select("id")
        .single()
        .throwOnError()
      if (is_bundle) await writeBundleItems(supabase, id, bundle_items)
      if (stockChanged) await writeStock(supabase, id, stock_was, stock)
      return { id }
    },
    { revalidate }
  )
}

// Replaces the count only if it is still the one she saw: an order may have just taken pieces.
async function writeStock(
  supabase: AdminContext["supabase"],
  id: string,
  from: number | null,
  to: number | null
) {
  const update = supabase.from("products").update({ stock_qty: to }).eq("id", id)
  const { data } = await (from === null ? update.is("stock_qty", null) : update.eq("stock_qty", from))
    .select("id")
    .throwOnError()
  if (data.length) return
  const { data: now } = await supabase.from("products").select("stock_qty").eq("id", id).single().throwOnError()
  throw stockMoved(now.stock_qty)
}

export async function setProductStock(input: unknown) {
  return adminAction(
    stockSchema,
    input,
    ({ id, from, to }, { supabase }) => writeStock(supabase, id, from, to),
    { revalidate }
  )
}

export async function setProductActive(input: unknown) {
  return adminAction(
    toggleSchema,
    input,
    async ({ id, active }, { supabase }) => {
      await supabase.from("products").update({ is_active: active }).eq("id", id).select("id").single().throwOnError()
    },
    { revalidate }
  )
}

export async function reorderProducts(input: unknown) {
  return adminAction(
    reorderSchema,
    input,
    ({ ids }, { supabase }) => saveSortOrder(supabase, "products", ids),
    { revalidate }
  )
}

// Only a product that was never ordered can go; otherwise it is switched off.
export async function deleteProduct(input: unknown) {
  return adminAction(
    idSchema,
    input,
    async ({ id }, { supabase }) => {
      const lines = await supabase
        .from("order_items")
        .select("id", { count: "exact", head: true })
        .eq("product_id", id)
        .throwOnError()
      if (lines.count) {
        throw new ActionError("هذا المنتج موجود في طلبيات سابقة. أوقفيه بدلاً من حذفه.")
      }
      const bundles = await bundlesContaining(supabase, id)
      if (bundles.length) {
        throw new ActionError(`هذا المنتج موجود في ${names(bundles)}. أخرجيه منها قبل حذفه.`)
      }
      const { data: images } = await supabase
        .from("product_images")
        .select("storage_path")
        .eq("product_id", id)
        .throwOnError()
      await supabase.from("products").delete().eq("id", id).throwOnError()
      await removeFiles(supabase, "product-images", images.map((image) => image.storage_path))
    },
    { revalidate }
  )
}

// ---------------------------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------------------------
const folderOf = (productId: string) => `products/${productId}`

async function assertRoomForImage(supabase: AdminContext["supabase"], productId: string) {
  const { count } = await supabase
    .from("product_images")
    .select("id", { count: "exact", head: true })
    .eq("product_id", productId)
    .throwOnError()
  if ((count ?? 0) >= MAX_PRODUCT_IMAGES) {
    throw new ActionError(`الحد ${MAX_PRODUCT_IMAGES} صور لكل منتج.`)
  }
}

export async function createProductImageUpload(input: unknown) {
  return adminAction(imageUploadSchema, input, async ({ productId, type }, { supabase }) => {
    await supabase.from("products").select("id").eq("id", productId).single().throwOnError()
    await assertRoomForImage(supabase, productId)
    return createSignedUpload(supabase, "product-images", folderOf(productId), type)
  })
}

export async function addProductImage(input: unknown) {
  return adminAction(
    addImageSchema,
    input,
    async ({ productId, path }, { supabase }) => {
      await assertUploaded(supabase, "product-images", folderOf(productId), path)
      await assertRoomForImage(supabase, productId)
      const sort_order = await nextSortOrder(supabase, "product_images", {
        column: "product_id",
        value: productId,
      })
      await supabase
        .from("product_images")
        .insert({ product_id: productId, storage_path: path, sort_order })
        .throwOnError()
    },
    { revalidate }
  )
}

export async function reorderProductImages(input: unknown) {
  return adminAction(
    reorderSchema,
    input,
    ({ ids }, { supabase }) => saveSortOrder(supabase, "product_images", ids),
    { revalidate }
  )
}

export async function deleteProductImage(input: unknown) {
  return adminAction(
    idSchema,
    input,
    async ({ id }, { supabase }) => {
      const { data } = await supabase
        .from("product_images")
        .delete()
        .eq("id", id)
        .select("storage_path")
        .single()
        .throwOnError()
      await removeFiles(supabase, "product-images", [data.storage_path])
    },
    { revalidate }
  )
}
