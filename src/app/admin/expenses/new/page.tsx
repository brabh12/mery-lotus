import type { Metadata } from "next"

import { ExpensesPageContent } from "@/components/admin/expenses/expenses-page"

export const metadata: Metadata = { title: "مصروف جديد" }

// The "+" sheet's link: the list with the add form already open.
export default function NewExpensePage({ searchParams }: PageProps<"/admin/expenses/new">) {
  return <ExpensesPageContent searchParams={searchParams} initialNew />
}
