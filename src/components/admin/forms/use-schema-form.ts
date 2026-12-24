"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useFormState, type DefaultValues, type FieldValues } from "react-hook-form"
import { toast } from "sonner"
import type * as z from "zod"

import { applyFieldErrors, useAdminAction } from "@/components/admin/forms/use-admin-action"
import { useUnsavedWarning } from "@/components/admin/forms/use-unsaved-warning"
import type { ActionResult } from "@/lib/admin/result"

// The standard admin form: validate with the schema, send what was typed to the Server Action
// (which validates it again), toast the outcome and show server errors under their fields.
//
//   const { form, onSubmit, pending } = useSchemaForm(expenseSchema, {
//     defaults, action: saveExpense, success: "حُفظ المصروف", onSuccess: onClose,
//   })
export function useSchemaForm<TInput extends FieldValues, TOutput, TData>(
  schema: z.ZodType<TOutput, TInput>,
  {
    defaults,
    action,
    success,
    onSuccess,
  }: {
    defaults: TInput
    action: (values: TInput) => Promise<ActionResult<TData>>
    success?: string | ((data: TData) => string) // left out when onSuccess shows its own toast
    onSuccess?: (data: TData) => void
  }
) {
  const form = useForm<TInput, unknown, TOutput>({
    resolver: zodResolver(schema),
    defaultValues: defaults as DefaultValues<TInput>,
  })
  const { isDirty } = useFormState({ control: form.control })
  const { run, pending } = useAdminAction()
  useUnsavedWarning(isDirty)

  const onSubmit = form.handleSubmit(() => {
    const values = form.getValues() as TInput
    run(() => action(values), {
      success: typeof success === "string" ? success : undefined,
      onSuccess: (data) => {
        if (typeof success === "function") toast.success(success(data))
        form.reset(values as DefaultValues<TInput>) // no longer "unsaved"
        onSuccess?.(data)
      },
      onFailure: (result) => applyFieldErrors(form, result.fieldErrors),
    })
  }, (_errors, event) => {
    // The first message on screen, also for choices that hold no focusable field.
    const element = event?.target as HTMLElement | undefined
    setTimeout(() => element?.querySelector('[role="alert"]')?.scrollIntoView({ block: "center" }))
  })

  return { form, onSubmit, pending }
}
