// Public URL of a file in the product-images bucket (public read).
export function productImageUrl(path: string): string {
  const encoded = path.split("/").map(encodeURIComponent).join("/")
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-images/${encoded}`
}
