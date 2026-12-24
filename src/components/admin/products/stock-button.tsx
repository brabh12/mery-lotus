"use client"

import { PackageCheck, PackageX } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { setProductStock } from "@/app/admin/products/actions"
import { SubmitButton } from "@/components/admin/forms/buttons"
import { CountStepper } from "@/components/admin/forms/count-stepper"
import { useAdminAction } from "@/components/admin/forms/use-admin-action"
import { SheetFrame } from "@/components/order/sheet-frame"
import { textButton } from "@/components/order/ui"
import { countPieces } from "@/lib/order/text"
import { MAX_STOCK } from "@/lib/schemas/catalog"
import { cn } from "@/lib/utils"

// The ready pieces of a product in the list; tapping changes the count.
export function StockButton({ id, name, stock }: { id: string; name: string; stock: number }) {
  const [open, setOpen] = useState(false)
  const Icon = stock > 0 ? PackageCheck : PackageX
  return (
    <>
      <button type="button" className={cn(textButton, stock === 0 && "text-warning")} onClick={() => setOpen(true)}>
        <Icon aria-hidden className="size-4" strokeWidth={1.75} />
        {stock > 0 ? `جاهزة: ${countPieces(stock)}` : "نفدت القطع الجاهزة"}
        <span className="sr-only">، تغيير العدد: {name}</span>
      </button>
      {open ? <StockSheet id={id} name={name} stock={stock} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

function StockSheet({ id, name, stock, onClose }: { id: string; name: string; stock: number; onClose: () => void }) {
  const router = useRouter()
  const [count, setCount] = useState(stock)
  const { run, pending } = useAdminAction()
  return (
    <SheetFrame open onClose={onClose} title="القطع الجاهزة" description={name}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (count === stock) return onClose()
          run(() => setProductStock({ id, from: stock, to: count }), {
            success: "حُفظ العدد",
            onSuccess: onClose,
            // An order took pieces meanwhile: show the count it left.
            onFailure: () => {
              onClose()
              router.refresh()
            },
          })
        }}
      >
        <CountStepper label="عدد القطع الجاهزة" value={count} min={0} max={MAX_STOCK} onChange={setCount} />
        <p className="text-sm text-muted-foreground">ينقص العدد وحده مع كل طلبية، ويعود عند إلغائها.</p>
        <SubmitButton pending={pending} className="w-full">
          حفظ العدد
        </SubmitButton>
      </form>
    </SheetFrame>
  )
}
