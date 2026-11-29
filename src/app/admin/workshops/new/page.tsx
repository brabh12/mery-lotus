import type { Metadata } from "next"

import { WorkshopsPageContent } from "@/components/admin/workshops/workshops-page"

export const metadata: Metadata = { title: "ورشة جديدة" }

// The "+" sheet's link: the list with the add form already open.
export default function NewWorkshopPage({ searchParams }: PageProps<"/admin/workshops/new">) {
  return <WorkshopsPageContent searchParams={searchParams} initialNew />
}
