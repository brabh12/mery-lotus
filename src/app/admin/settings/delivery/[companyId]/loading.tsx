import { FormSkeleton } from "@/components/admin/skeletons"

export default function Loading() {
  return <FormSkeleton title="أسعار التوصيل" back={{ href: "/admin/settings/delivery", label: "التوصيل" }} />
}
