import { RecordMissing } from "@/components/admin/record-missing"

export default function OrderNotFound() {
  return <RecordMissing href="/admin/orders" label="كل الطلبيات" title="لم نجد هذه الطلبية" />
}
