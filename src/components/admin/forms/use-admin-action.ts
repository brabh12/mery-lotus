"use client"

import { unstable_rethrow } from "next/navigation"
import { useTransition } from "react"
import type { FieldValues, Path, UseFormReturn } from "react-hook-form"
import { toast } from "sonner"

import { ADMIN_MESSAGES } from "@/lib/admin/messages"
import type { ActionResult } from "@/lib/admin/result"

type Options<T> = {
  success?: string // toast on success
  onSuccess?: (data: T) => void
}

// Calls a Server Action with a pending flag and a toast for each outcome.
export function useAdminAction() {
  const [pending, startTransition] = useTransition()

  function run<T>(
    call: () => Promise<ActionResult<T>>,
    { success, onSuccess, onFailure }: Options<T> & {
      onFailure?: (result: Extract<ActionResult<T>, { ok: false }>) => void
    } = {}
  ) {
    startTransition(async () => {
      let result: ActionResult<T>
      try {
        result = await call()
      } catch (error) {
        unstable_rethrow(error)
        result = { ok: false, error: ADMIN_MESSAGES.unavailable } // offline
      }
      if (result.ok) {
        if (success) toast.success(success)
        onSuccess?.(result.data)
      } else {
        toast.error(result.error)
        onFailure?.(result)
      }
    })
  }

  return { run, pending }
}

// Shows errors returned by the server under their fields.
export function applyFieldErrors<TInput extends FieldValues, TContext, TOutput>(
  form: UseFormReturn<TInput, TContext, TOutput>,
  fieldErrors: Record<string, string> | undefined
) {
  Object.entries(fieldErrors ?? {}).forEach(([path, message], index) => {
    if (path) form.setError(path as Path<TInput>, { message }, { shouldFocus: index === 0 })
  })
}
