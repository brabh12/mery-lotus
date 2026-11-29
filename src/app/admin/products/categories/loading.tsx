import { FormSkeleton } from "@/components/admin/skeletons"

export default function Loading() {
  return <FormSkeleton title="الفئات" back={{ href: "/admin/products", label: "المنتجات" }} />
}
