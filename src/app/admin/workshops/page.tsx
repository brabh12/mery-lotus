import type { Metadata } from "next"

import { WorkshopsPageContent } from "@/components/admin/workshops/workshops-page"

export const metadata: Metadata = { title: "الورشات" }

export default function WorkshopsPage({ searchParams }: PageProps<"/admin/workshops">) {
  return <WorkshopsPageContent searchParams={searchParams} initialNew={false} />
}
