import { FormSkeleton } from "@/components/admin/skeletons"

export default function Loading() {
  return <FormSkeleton title="منتج جديد" back={{ href: "/admin/products", label: "المنتجات" }} />
}
