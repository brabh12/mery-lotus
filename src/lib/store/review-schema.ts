// One review of a delivered product, checked by the same schema in the browser and on the server.
// submit_review checks again. zod/mini keeps the page light.
import * as z from "zod/mini"

export const REVIEW_BODY_MAX = 600
export const REVIEW_NAME_MAX = 40

const length = (text: string) => Array.from(text).length // characters, as the database counts

export const reviewSchema = z.object({
  token: z.guid(),
  product_id: z.guid(),
  rating: z.int().check(z.minimum(1, "اختاري عدد النجوم."), z.maximum(5)),
  body: z.string().check(
    z.trim(),
    z.refine((text) => text === "" || length(text) >= 3, "أضيفي كلمات أكثر، أو اتركي الحقل فارغاً."),
    z.refine((text) => length(text) <= REVIEW_BODY_MAX, "النص طويل جداً. اختصريه.")
  ),
  display_name: z.string().check(
    z.trim(),
    z.minLength(1, "اكتبي الاسم الذي يظهر مع رأيكِ."),
    z.refine((text) => length(text) <= REVIEW_NAME_MAX, "الاسم طويل جداً. اختصريه.")
  ),
  honeypot: z.string().check(z.maxLength(500)),
})

export type ReviewInput = z.input<typeof reviewSchema>
