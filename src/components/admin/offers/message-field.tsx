"use client"

import { useId } from "react"

import { TextAreaInput } from "@/components/admin/forms/controls"
import { RibbonView } from "@/components/store/announcement-ribbon"
import { MAX_ANNOUNCEMENT } from "@/lib/schemas/announcements"
import { cn } from "@/lib/utils"

// The ribbon as customers see it, with the text as typed.
export function RibbonPreview({ message, linked }: { message: string; linked: boolean }) {
  return (
    <div role="group" aria-label="شكل الإعلان في المتجر" className="-mx-4 bg-background py-2">
      <RibbonView message={message.trim() || "يظهر نص الإعلان هنا"} linked={linked} />
    </div>
  )
}

export function MessageField({
  value,
  onChange,
  error,
}: {
  value: string
  onChange: (value: string) => void
  error?: string
}) {
  const id = useId()
  return (
    <TextAreaInput
      id={id}
      label="نص الإعلان"
      rows={2}
      className="min-h-20"
      value={value}
      onChange={onChange}
      error={error}
      hint={
        <span className={cn("tabular-nums", value.trim().length > MAX_ANNOUNCEMENT && "font-medium text-destructive")}>
          <bdi dir="ltr">
            {value.trim().length}/{MAX_ANNOUNCEMENT}
          </bdi>{" "}
          حرفاً
        </span>
      }
    />
  )
}
