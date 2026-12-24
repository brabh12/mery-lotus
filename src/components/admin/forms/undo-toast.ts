"use client"

import { toast } from "sonner"

import { ADMIN_MESSAGES } from "@/lib/admin/messages"
import type { ActionResult } from "@/lib/admin/result"

// "Done", with «تراجع» for eight seconds.
export function toastWithUndo(
  message: string,
  undo: () => Promise<ActionResult<unknown>>,
  undone: string
) {
  toast.success(message, {
    duration: 8000,
    action: {
      label: "تراجع",
      onClick: async () => {
        const result = await undo().catch(() => ({ ok: false as const, error: ADMIN_MESSAGES.unavailable }))
        if (result.ok) toast.success(undone)
        else toast.error(result.error)
      },
    },
  })
}
