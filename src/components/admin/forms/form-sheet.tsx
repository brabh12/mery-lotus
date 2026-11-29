"use client"

import { useId, useLayoutEffect, useRef, type FormEventHandler, type ReactNode } from "react"

import { SubmitButton } from "@/components/admin/forms/buttons"
import { SheetFrame } from "@/components/order/sheet-frame"
import { FieldGroup } from "@/components/ui/field"

// Bottom sheet holding one add / edit form, with its save button fixed at the bottom.
//
// Render it only while it is open ({editing ? <ThingSheet /> : null}), with useForm inside
// ThingSheet: each opening then starts from the stored values. It also closes when the admin
// navigates away, because the page is kept alive and must not come back with a sheet open.
export function FormSheet({
  onClose,
  title,
  description,
  submitLabel,
  pending,
  onSubmit,
  danger,
  children,
}: {
  onClose: () => void
  title: ReactNode
  description?: string
  submitLabel: string
  pending: boolean
  onSubmit: FormEventHandler<HTMLFormElement>
  danger?: ReactNode // delete button, kept away from the save button
  children: ReactNode
}) {
  const formId = useId()
  const close = useRef(onClose)
  useLayoutEffect(() => {
    close.current = onClose
  })
  const mounted = useRef(false)
  useLayoutEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      // Checked a moment later: development mode unmounts and remounts effects at once.
      queueMicrotask(() => {
        if (!mounted.current) close.current()
      })
    }
  }, [])

  return (
    <SheetFrame
      open
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <SubmitButton form={formId} pending={pending} className="w-full">
          {submitLabel}
        </SubmitButton>
      }
    >
      <form id={formId} noValidate onSubmit={onSubmit}>
        <FieldGroup>{children}</FieldGroup>
      </form>
      {danger ? <div className="mt-8 border-t pt-4">{danger}</div> : null}
    </SheetFrame>
  )
}
