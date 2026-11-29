import { shopTime } from "@/lib/format-date"
import { workshopDay } from "@/lib/workshops/text"

// "السبت 12 ديسمبر 2026، من 14:00 إلى 17:00", in the shop's zone.
export function WorkshopWhen({ startsAt, endsAt }: { startsAt: string; endsAt: string | null }) {
  const time = (value: string) => (
    <bdi dir="ltr" className="tabular-nums">
      {shopTime(value)}
    </bdi>
  )
  return (
    <span className="min-w-0">
      {workshopDay(startsAt)}،{" "}
      <span className="whitespace-nowrap">
        {endsAt ? (
          <>
            من {time(startsAt)} إلى {time(endsAt)}
          </>
        ) : (
          <>الساعة {time(startsAt)}</>
        )}
      </span>
    </span>
  )
}
