import type { Metadata } from "next"

import { NewOrderForm } from "@/components/admin/orders/new-order-form"
import { PageHeader } from "@/components/admin/page-header"
import { requireAdmin } from "@/lib/auth/admin"
import { loadCatalogChoices, loadDeliveryChoices } from "@/lib/orders/queries"

export const metadata: Metadata = { title: "طلبية جديدة" }

export default async function NewOrderPage() {
  const { supabase } = await requireAdmin()
  const [catalog, delivery] = await Promise.all([
    loadCatalogChoices(supabase),
    loadDeliveryChoices(supabase),
  ])

  return (
    <div className="max-w-2xl">
      <PageHeader title="طلبية جديدة" back={{ href: "/admin/orders", label: "الطلبيات" }} />
      <NewOrderForm catalog={catalog} delivery={delivery} />
    </div>
  )
}
