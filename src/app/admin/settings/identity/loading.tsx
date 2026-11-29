import { BACK_TO_SETTINGS } from "@/components/admin/settings/page-frame"
import { FormSkeleton } from "@/components/admin/skeletons"

export default function Loading() {
  return <FormSkeleton title="الهوية" back={BACK_TO_SETTINGS} />
}
