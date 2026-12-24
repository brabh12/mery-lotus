"use client"

import { CircleStop, Trash2 } from "lucide-react"
import { useId, useState } from "react"
import { useWatch } from "react-hook-form"

import { deleteAnnouncement, saveAnnouncement, setAnnouncementActive } from "@/app/admin/offers/actions"
import { ChoiceChips } from "@/components/admin/forms/choices"
import { ConfirmButton, dangerTrigger } from "@/components/admin/forms/confirm-button"
import { DateInput, TextInput, type SelectOption } from "@/components/admin/forms/controls"
import { SelectField } from "@/components/admin/forms/fields"
import { FormSheet } from "@/components/admin/forms/form-sheet"
import { toastWithUndo } from "@/components/admin/forms/undo-toast"
import { useAdminAction } from "@/components/admin/forms/use-admin-action"
import { useSchemaForm } from "@/components/admin/forms/use-schema-form"
import { MessageField, RibbonPreview } from "@/components/admin/offers/message-field"
import { WindowFields, windowDefaults } from "@/components/admin/offers/window-fields"
import { outlineButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import {
  linkTargetName,
  NO_BLANKS,
  type Preset,
  type PresetBlanks,
} from "@/lib/admin/offers/messages"
import type { Announcement, OfferTargets } from "@/lib/admin/offers/types"
import { shopToday } from "@/lib/format-date"
import { announcementSchema, linkValue } from "@/lib/schemas/announcements"
import type { WindowValues } from "@/lib/schemas/offer-window"
import { cn } from "@/lib/utils"

// Text, destination and end of a new announcement: one being repeated, or one for an offer.
export type AnnouncementDraft = { message: string; link: string } & Partial<Pick<WindowValues, "end" | "end_date">>

function linkOptions(targets: OfferTargets, current: string): SelectOption[] {
  const options: SelectOption[] = [
    { value: "none", label: "بلا رابط" },
    { value: "offers", label: "صفحة العروض" },
    { value: "ready", label: "القطع الجاهزة" },
    { value: "photo", label: "الطلب بالصورة" },
    ...targets.categories
      .filter((entry) => entry.is_active)
      .map((entry) => ({ value: linkValue("category", entry.id), label: entry.name, group: "فئة" })),
    ...targets.products
      .filter((entry) => entry.is_active)
      .map((entry) => ({ value: linkValue("product", entry.id), label: entry.name, group: "منتج" })),
    ...targets.workshops.map((entry) => ({ value: linkValue("workshop", entry.id), label: entry.title, group: "ورشة" })),
  ]
  // The stored target may be hidden or over since.
  if (!options.some((option) => option.value === current)) {
    options.push({ value: current, label: `${linkTargetName(current, targets) || "وجهة سابقة"} (لا تظهر الآن)` })
  }
  return options
}

export function AnnouncementSheet({
  announcement,
  draft,
  live,
  presets,
  targets,
  onClose,
}: {
  announcement: Announcement | null // null: a new one
  draft?: AnnouncementDraft
  live: Announcement | null // the one customers see now
  presets: Preset[]
  targets: OfferTargets
  onClose: () => void
}) {
  const [newId] = useState(() => crypto.randomUUID())
  const { form, onSubmit, pending } = useSchemaForm(announcementSchema, {
    defaults: {
      id: announcement?.id ?? newId,
      is_new: announcement === null,
      message: announcement?.message ?? draft?.message ?? "",
      link: announcement ? linkValue(announcement.link_kind, announcement.link_id) : (draft?.link ?? "none"),
      ...windowDefaults(announcement ?? undefined),
      ...(draft?.end ? { end: draft.end, end_date: draft.end_date ?? "" } : {}),
    },
    action: saveAnnouncement,
    success: announcement ? "حُفظ الإعلان" : undefined,
    onSuccess: ({ id }) => {
      if (!announcement) {
        toastWithUndo(
          form.getValues("start") === "later" ? "جُدول الإعلان" : "نُشر الإعلان",
          () => deleteAnnouncement({ id }),
          "أُلغي نشر الإعلان"
        )
      }
      onClose()
    },
  })
  const { control, setValue } = form
  const [message, link] = useWatch({ control, name: ["message", "link"] })

  // The preset in use, and what it wrote: once she edits the text, it is hers.
  const [preset, setPreset] = useState<Preset | null>(null)
  const [blanks, setBlanks] = useState<PresetBlanks>(NO_BLANKS)
  const [written, setWritten] = useState<string | null>(null)

  function write(next: Preset, target: string, values: PresetBlanks) {
    const text = next.text(linkTargetName(target, targets), values)
    setWritten(text)
    setValue("message", text, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })
  }

  function choosePreset(next: Preset) {
    setPreset(next)
    setBlanks(NO_BLANKS)
    setValue("link", next.link, { shouldDirty: true })
    if (next.end !== undefined) {
      setValue("end", next.end ? "date" : "none")
      setValue("end_date", next.end)
    }
    write(next, next.link, NO_BLANKS)
  }

  function fillBlank(name: keyof PresetBlanks, value: string) {
    const values = { ...blanks, [name]: value }
    setBlanks(values)
    if (name === "date" && value) {
      setValue("end", "date")
      setValue("end_date", value)
    }
    if (preset) write(preset, link, values)
  }

  return (
    <FormSheet
      onClose={onClose}
      title={announcement ? "تعديل الإعلان" : "إعلان جديد"}
      submitLabel={announcement ? "حفظ التعديلات" : "نشر الإعلان"}
      pending={pending}
      onSubmit={onSubmit}
      danger={
        announcement ? (
          <ConfirmButton
            title="حذف هذا الإعلان؟"
            description="يختفي الإعلان من المتجر ومن هذه القائمة نهائياً."
            action={() => deleteAnnouncement({ id: announcement.id })}
            success="حُذف الإعلان"
            onSuccess={onClose}
            className={dangerTrigger}
          >
            <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
            حذف الإعلان
          </ConfirmButton>
        ) : null
      }
    >
      {!announcement && live ? <LiveNote live={live} /> : null}

      <RibbonPreview message={message} linked={link !== "none"} />

      {!announcement && presets.length > 0 ? (
        <ChoiceChips
          name="announcement-preset"
          legend="نص جاهز"
          options={presets.map((entry) => ({ value: entry.id, label: entry.label }))}
          value={preset?.id ?? null}
          onChange={(id) => choosePreset(presets.find((entry) => entry.id === id)!)}
        />
      ) : null}

      {preset?.blanks?.includes("occasion") ? (
        <TextInput id="preset-occasion" label="المناسبة" placeholder="مثال: عيد الفطر" maxLength={20} autoComplete="off" value={blanks.occasion} onChange={(value) => fillBlank("occasion", value)} />
      ) : null}
      {preset?.blanks?.includes("date") ? (
        <DateInput id="preset-date" label="آخر موعد للطلب" min={shopToday()} value={blanks.date} onChange={(value) => fillBlank("date", value)} />
      ) : null}
      {preset?.blanks?.includes("duration") ? (
        <TextInput id="preset-duration" label="المدة قبل المناسبة" placeholder="مثال: شهر" maxLength={15} autoComplete="off" value={blanks.duration} onChange={(value) => fillBlank("duration", value)} />
      ) : null}

      <MessageField
        value={message}
        onChange={(value) => setValue("message", value, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })}
        error={form.formState.errors.message?.message}
      />

      <SelectField
        control={control}
        name="link"
        label="عند الضغط على الإعلان"
        options={linkOptions(targets, link)}
        onPick={(value) => {
          if (preset && message === written && linkTargetName(value, targets)) write(preset, value, blanks)
        }}
      />

      <WindowFields form={form} />
    </FormSheet>
  )
}

function LiveNote({ live }: { live: Announcement }) {
  const id = useId()
  const { run, pending } = useAdminAction()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2 rounded-xl bg-muted p-3">
      <p id={id} className="text-sm text-muted-foreground">
        يظهر الآن، ويحلّ الإعلان الجديد محلّه:
      </p>
      <p className="font-medium wrap-anywhere">{live.message}</p>
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        className={cn(outlineButton, "gap-2 self-start")}
        onClick={() =>
          run(() => setAnnouncementActive({ id: live.id, active: false }), { success: "أُوقف الإعلان" })
        }
      >
        <CircleStop aria-hidden className="size-5" strokeWidth={1.75} />
        إيقاف الآن
      </Button>
    </section>
  )
}
