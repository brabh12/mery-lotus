import { formatDZD } from "@/lib/format"
import { formatDate } from "@/lib/format-date"
import { fillTemplate, type TemplateValues } from "@/lib/orders/templates"

// Made-up values, only to show how a template reads. Real values come from the order.
const SAMPLE: TemplateValues = {
  name: "سارة",
  ref: "ML-2026-0001",
  total: formatDZD(3000),
  balance: formatDZD(2000),
  date: formatDate(Date.UTC(2026, 0, 15)),
}

export const previewMessage = (body: string) => fillTemplate(body, SAMPLE)
