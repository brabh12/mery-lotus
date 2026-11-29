"use client"

import type { ComponentProps } from "react"

import { NativeSelect } from "@/components/admin/forms/controls"

// A choice in a GET form that applies as soon as it is made.
export function SubmitOnChangeSelect(props: ComponentProps<"select">) {
  return <NativeSelect {...props} onChange={(event) => event.currentTarget.form?.requestSubmit()} />
}
