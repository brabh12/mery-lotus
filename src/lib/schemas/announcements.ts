// The announcement ribbon: one schema for the form and its Server Action.
import * as z from "zod"

import { FIELD_MESSAGES } from "@/lib/schemas/fields"
import { windowProblem, windowShape } from "@/lib/schemas/offer-window"
import { isUuid } from "@/lib/utils"

export const MAX_ANNOUNCEMENT = 60 // two lines on a 360px phone (the database allows 90)

export const announcementText = z
  .string()
  .transform((value) => value.replace(/\s+/g, " ").trim())
  .pipe(
    z
      .string()
      .min(1, FIELD_MESSAGES.required)
      .min(3, "اكتبي ثلاثة أحرف على الأقل.")
      .max(MAX_ANNOUNCEMENT, `اختصري النص إلى ${MAX_ANNOUNCEMENT} حرفاً.`)
      .refine((value) => !/[{}]/.test(value), "أكملي ما بين القوسين {}.")
  )

export const SIMPLE_LINKS = ["none", "offers", "ready", "photo"] as const
export const TARGET_LINKS = ["category", "product", "workshop"] as const
type SimpleLink = (typeof SIMPLE_LINKS)[number]
type TargetLink = (typeof TARGET_LINKS)[number]

// The picker holds one value: "offers", or "category:<id>".
export const linkValue = (kind: SimpleLink | TargetLink, id: string | null) => (id ? `${kind}:${id}` : kind)

const linkSchema = z.string().transform((value, ctx) => {
  const [kind, id] = value.split(":")
  if (id === undefined && (SIMPLE_LINKS as readonly string[]).includes(kind)) {
    return { link_kind: kind as SimpleLink | TargetLink, link_id: null }
  }
  if (id && isUuid(id) && (TARGET_LINKS as readonly string[]).includes(kind)) {
    return { link_kind: kind as SimpleLink | TargetLink, link_id: id as string | null }
  }
  ctx.addIssue({ code: "custom", message: "اختاري وجهة الإعلان." })
  return z.NEVER
})

export const announcementSchema = z
  .object({
    id: z.guid(), // chosen by the browser: a repeated submit publishes once
    is_new: z.boolean(),
    message: announcementText,
    link: linkSchema,
    ...windowShape,
  })
  .superRefine((values, ctx) => {
    const problem = windowProblem(values)
    if (problem) ctx.addIssue({ code: "custom", path: [problem.path], message: problem.message })
  })
export type AnnouncementValues = z.input<typeof announcementSchema>
