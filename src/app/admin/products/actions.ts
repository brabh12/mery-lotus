"use server"

import { randomUUID } from "node:crypto"

import { ActionError, adminAction, type AdminContext } from "@/lib/admin/action"
import { nextSortOrder, saveSortOrder } from "@/lib/admin/reorder"
import { assertUploaded, createSignedUpload, removeFiles } from "@/lib/admin/storage"
import {
  addImageSchema,
  categorySchema,
  imageUploadSchema,
  MAX_PRODUCT_IMAGES,
  productSchema,
} from "@/lib/schemas/catalog"
import { idSchema, reorderSchema, toggleSchema } from "@/lib/schemas/fields"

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
      const [products, lines] = await Promise.all([
        supabase.from("products").select("id", { count: "exact", head: true }).eq("category_id", id).throwOnError(),
        supabase.from("order_items").select("id", { count: "exact", head: true }).eq("category_id", id).throwOnError(),
      ])
      if (products.count) {
        throw new ActionError("في هذه الفئة منتجات. انقليها إلى فئة أخرى أولاً.")
      }
      if (lines.count) {
        throw new ActionError("هذه الفئة مرتبطة بطلبيات سابقة. أوقفيها بدلاً من حذفها.")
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

export async function saveProduct(input: unknown) {
  return adminAction(
    productSchema,
    input,
    async ({ id, option_groups, is_custom_quote, base_price, is_active, ...fields }, { supabase }) => {
      const product = {
        ...fields,
        is_custom_quote,
        base_price: is_custom_quote ? 0 : base_price,
      }

      if (!id) {
        const sort_order = await nextSortOrder(supabase, "products", {
          column: "category_id",
          value: product.category_id,
        })
        // Hidden until its options are saved, so a customer never sees half a product.
        const { data } = await supabase
          .from("products")
          .insert({ ...product, sort_order, is_active: false })
          .select("id")
          .single()
          .throwOnError()
        try {
          await writeOptions(supabase, data.id, option_groups)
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
        .select("category_id")
        .eq("id", id)
        .single()
        .throwOnError()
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
      return { id }
    },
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
