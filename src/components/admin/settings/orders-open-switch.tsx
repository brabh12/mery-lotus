"use client"

import { setOrdersOpen } from "@/app/admin/settings/actions"
import { ActiveToggle } from "@/components/admin/forms/toggle"

// Saves at once: closing the shop should not wait for a save button.
export function OrdersOpenSwitch({ open }: { open: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border bg-card p-4">
      <div>
        <h2 className="font-medium">استقبال الطلبيات من النموذج</h2>
        <p className="text-sm text-muted-foreground">يُحفظ التغيير فوراً.</p>
      </div>
      <ActiveToggle
        checked={open}
        label="استقبال الطلبيات من النموذج"
        text={(next) => (next ? "مفتوح" : "متوقف")}
        action={(next) => setOrdersOpen({ open: next })}
        success={(next) => (next ? "عاد استقبال الطلبيات" : "توقف استقبال الطلبيات")}
      />
    </div>
  )
}
