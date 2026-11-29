import { RecordMissing } from "@/components/admin/record-missing"

export default function AdminNotFound() {
  return (
    <RecordMissing
      href="/admin"
      label="الرئيسية"
      title="هذه الصفحة غير موجودة"
      description="ربما تغيّر الرابط، أو كُتب بشكل غير صحيح."
    />
  )
}
