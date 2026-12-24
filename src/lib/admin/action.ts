import "server-only"

import { revalidatePath, updateTag } from "next/cache"
import { unstable_rethrow } from "next/navigation"
import type * as z from "zod"

import { ADMIN_MESSAGES } from "@/lib/admin/messages"
import type { ActionResult } from "@/lib/admin/result"
import { requireAdmin } from "@/lib/auth/admin"
import { CATALOG_TAG } from "@/lib/catalog"
import { dbErrorCode } from "@/lib/rpc-types"

export type AdminContext = Awaited<ReturnType<typeof requireAdmin>>

// A refusal the admin should read, thrown from inside an action handler.
export class ActionError extends Error {
  constructor(
    message: string,
    readonly fieldErrors?: Record<string, string>
  ) {
    super(message)
  }
}

// Workshops: the home page lists the open ones.
const CATALOG_SECTIONS = ["/admin/products", "/admin/settings", "/admin/offers", "/admin/reviews", "/admin/workshops"]

// Postgres / PostgREST error codes an action can word for its own table.
export type DbMessages = Partial<Record<"23505" | "23503" | "23514" | "PGRST116", string>>

const DEFAULT_DB_MESSAGES: Record<string, string> = {
  "23505": ADMIN_MESSAGES.duplicate,
  "23503": ADMIN_MESSAGES.inUse,
  "23514": ADMIN_MESSAGES.outOfRange,
  PGRST116: ADMIN_MESSAGES.notFound, // .single() matched no row
}

// The body of every admin Server Action:
//
//   export async function saveThing(input: unknown) {
//     return adminAction(thingSchema, input, async (data, { supabase }) => {
//       await supabase.from("things").insert(data).throwOnError()
//     }, { revalidate: ["/admin/things"] })
//   }
//
// It checks the admin, validates the input with the schema the form also uses, turns database
// errors into Arabic messages and refreshes the pages under each `revalidate` path.
export async function adminAction<Schema extends z.ZodType, Result = void>(
  schema: Schema,
  input: unknown,
  handler: (data: z.output<Schema>, context: AdminContext) => Promise<Result>,
  options: { revalidate?: string[]; dbMessages?: DbMessages } = {}
): Promise<ActionResult<Result>> {
  try {
    const context = await requireAdmin()

    const parsed = schema.safeParse(input)
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        fieldErrors[issue.path.join(".")] ??= issue.message
      }
      return { ok: false, error: ADMIN_MESSAGES.invalid, fieldErrors }
    }

    const data = await handler(parsed.data, context)
    for (const path of options.revalidate ?? []) revalidatePath(path, "layout")
    // Products, categories, settings, delivery, wilayas, offers and reviews all live under these
    // sections and all feed the store: expire its cached catalog so the change shows at once.
    if (options.revalidate?.some((path) => CATALOG_SECTIONS.some((s) => path.startsWith(s)))) {
      updateTag(CATALOG_TAG)
    }
    return { ok: true, data }
  } catch (error) {
    unstable_rethrow(error) // redirects to /login or /access-denied
    if (error instanceof ActionError) {
      return { ok: false, error: error.message, fieldErrors: error.fieldErrors }
    }
    const code = (error as { code?: string } | null)?.code
    const known =
      code && (options.dbMessages?.[code as keyof DbMessages] ?? DEFAULT_DB_MESSAGES[code])
    if (known) return { ok: false, error: known }
    if (dbErrorCode(error as { message?: string }) === "ML_INVALID_BUNDLE") {
      return { ok: false, error: ADMIN_MESSAGES.invalidBundle }
    }

    console.error("admin action failed", error)
    return { ok: false, error: ADMIN_MESSAGES.unavailable }
  }
}
