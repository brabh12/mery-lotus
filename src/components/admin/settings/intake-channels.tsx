"use client"

import { setIntakeChannel } from "@/app/admin/settings/actions"
import { ActiveToggle } from "@/components/admin/forms/toggle"

// What the public order form offers. Each switch saves at once; the database keeps at least
// one of the two on (to stop orders altogether, the owner closes the form above).
export function IntakeChannels({
  catalogVisible,
  photoRequests,
}: {
  catalogVisible: boolean
  photoRequests: boolean
}) {
  return (
    <section
      aria-labelledby="intake-channels-title"
      className="flex flex-col rounded-2xl border bg-card p-4"
    >
      <h2 id="intake-channels-title" className="font-medium">
        ما يظهر في نموذج الطلبية
      </h2>
      <div className="flex items-center justify-between gap-4 border-b py-3">
        <div>
          <h3 className="font-medium">عرض المنتجات</h3>
          <p className="text-sm text-muted-foreground">تختار الزبونة من منتجاتكِ بأسعارها.</p>
        </div>
        <ActiveToggle
          checked={catalogVisible}
          label="عرض المنتجات في نموذج الطلبية"
          text={(on) => (on ? "ظاهرة" : "مخفية")}
          action={(on) => setIntakeChannel({ channel: "catalog", on })}
          success={(on) => (on ? "أصبحت المنتجات ظاهرة" : "أُخفيت المنتجات")}
        />
      </div>
      <div className="flex items-center justify-between gap-4 pt-3">
        <div>
          <h3 className="font-medium">الطلب بالصورة</h3>
          <p className="text-sm text-muted-foreground">
            ترسل الزبونة صورة منتج أعجبها مع وصف، وتحدّدين السعر لاحقاً.
          </p>
        </div>
        <ActiveToggle
          checked={photoRequests}
          label="الطلب بالصورة في نموذج الطلبية"
          text={(on) => (on ? "مفعّل" : "متوقف")}
          action={(on) => setIntakeChannel({ channel: "photos", on })}
          success={(on) => (on ? "فُعّل الطلب بالصورة" : "أُوقف الطلب بالصورة")}
        />
      </div>
      {catalogVisible !== photoRequests && (
        <p className="mt-3 border-t pt-3 text-sm text-muted-foreground">
          يبقى أحدهما مفعّلاً على الأقل. لإيقاف الطلبيات مؤقتاً استعملي «استقبال الطلبيات من النموذج».
        </p>
      )}
    </section>
  )
}
