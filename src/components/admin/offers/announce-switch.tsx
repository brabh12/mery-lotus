"use client"

import type { UseFormReturn } from "react-hook-form"

import { SwitchField } from "@/components/admin/forms/fields"
import { MessageField, RibbonPreview } from "@/components/admin/offers/message-field"

type AnnounceValues = { announce: boolean; announce_message: string | null }

// «نشر إعلان بهذا العرض»: off by default. The text follows the offer until she edits it.
export function AnnounceSwitch<T extends AnnounceValues>({
  form,
  suggestion,
}: {
  form: UseFormReturn<T, unknown, unknown>
  suggestion: string
}) {
  const { control, watch, setValue, formState } = form as unknown as UseFormReturn<AnnounceValues>
  const { announce, announce_message } = watch()
  const message = announce_message ?? suggestion

  return (
    <div className="flex flex-col gap-4 border-t pt-4">
      <SwitchField
        control={control}
        name="announce"
        label="نشر إعلان بهذا العرض"
        description="يظهر في شريط أعلى المتجر، ويبدأ وينتهي مع العرض."
      />
      {announce ? (
        <>
          <RibbonPreview message={message} linked />
          <MessageField
            value={message}
            onChange={(value) =>
              setValue("announce_message", value, { shouldDirty: true, shouldValidate: formState.isSubmitted })
            }
            error={formState.errors.announce_message?.message}
          />
        </>
      ) : null}
    </div>
  )
}

export function announcedToast(what: string, announced: boolean | null, stopped: boolean): string {
  if (stopped) return `${what}، وأُوقف إعلانه القديم. يمكنكِ نشر إعلان جديد.`
  if (announced === null) return what
  return announced ? `${what}، ونُشر إعلانه` : `${what}، وتعذّر نشر إعلانه. انشريه من قائمة الإعلانات.`
}
