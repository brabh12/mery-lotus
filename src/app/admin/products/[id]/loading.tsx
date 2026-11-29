import { FormSkeleton } from "@/components/admin/skeletons"

export default function Loading() {
  return <FormSkeleton title="تعديل المنتج" back={{ href: "/admin/products", label: "المنتجات" }} />
}
