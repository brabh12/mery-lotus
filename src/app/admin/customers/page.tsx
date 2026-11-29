import type { Metadata } from "next"

import { CustomerList } from "@/components/admin/customers/customer-list"
import { PageHeader } from "@/components/admin/page-header"
import { requireAdmin } from "@/lib/auth/admin"
import { parseCustomerFilters } from "@/lib/customers/filters"
import { loadCustomers } from "@/lib/customers/queries"
import { shopToday } from "@/lib/format-date"

export const metadata: Metadata = { title: "الزبونات" }

export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  const { supabase } = await requireAdmin()
  const filters = parseCustomerFilters(await searchParams)
  const list = await loadCustomers(supabase, filters)

  return (
    <div className="max-w-2xl">
      <PageHeader title="الزبونات" back={{ href: "/admin/more", label: "المزيد" }} />
      <CustomerList list={list} filters={filters} today={shopToday()} />
    </div>
  )
}
