import type { Metadata } from "next"

import { ExpensesPageContent } from "@/components/admin/expenses/expenses-page"

export const metadata: Metadata = { title: "المصاريف" }

export default function ExpensesPage({ searchParams }: PageProps<"/admin/expenses">) {
  return <ExpensesPageContent searchParams={searchParams} initialNew={false} />
}
