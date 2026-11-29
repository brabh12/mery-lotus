import { FormSkeleton } from "@/components/admin/skeletons"

export default function Loading() {
  return <FormSkeleton title="بلديات الولاية" back={{ href: "/admin/settings/locations", label: "الولايات والبلديات" }} />
}
