// Customer screens: notes and blacklist. Shared by the browser form and its Server Action.
import * as z from "zod"

import { optionalText, requiredText } from "@/lib/schemas/fields"

export const customerNotesSchema = z.object({
  id: z.guid(),
  notes: optionalText(1000),
})
export type CustomerNotesValues = z.input<typeof customerNotesSchema>

export const blockCustomerSchema = z.object({
  id: z.guid(),
  reason: requiredText(200),
})
export type BlockCustomerValues = z.input<typeof blockCustomerSchema>
