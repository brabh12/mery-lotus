import { FormSkeleton } from "@/components/admin/skeletons"

export default function Loading() {
  return <FormSkeleton title="طلبية جديدة" back={{ href: "/admin/orders", label: "الطلبيات" }} />
}
