"use client"

import { Pencil, Trash2 } from "lucide-react"

import { Money } from "@/components/money"
import { countPhotos, LocalPhoto, PHOTO_REQUEST_NAME } from "@/components/order/photo-request"
import { needsSheet } from "@/components/order/product-grid"
import { QtyStepper } from "@/components/order/qty-stepper"
import { SheetFrame } from "@/components/order/sheet-frame"
import { focusRing, primaryButton, textButton } from "@/components/order/ui"
import { Button } from "@/components/ui/button"
import type { Cart, CartLine } from "@/lib/order/pricing"

export function OptionsText({ line }: { line: CartLine }) {
  if (line.options.length === 0) return null
  return (
    <p className="text-sm text-muted-foreground">
      {line.options.map((o) => `${o.group_name}: ${o.name}`).join("، ")}
    </p>
  )
}

export function CartSheet({
  open,
  cart,
  photoRequest,
  photos,
  onClose,
  onQty,
  onRemove,
  onEdit,
  onEditPhotoRequest,
  onRemovePhotoRequest,
}: {
  open: boolean
  cart: Cart
  photoRequest: { description: string } | null // null also when it is the whole form
  photos: File[]
  onClose: () => void
  onQty: (key: string, qty: number) => void
  onRemove: (key: string) => void
  onEdit: (productId: string, key: string) => void
  onEditPhotoRequest: () => void
  onRemovePhotoRequest: () => void
}) {
  return (
    <SheetFrame
      open={open}
      onClose={onClose}
      title="طلبيتكِ"
      footer={
        <Button type="button" className={`${primaryButton} w-full`} onClick={onClose}>
          تم
        </Button>
      }
    >
      {cart.lines.length === 0 && !photoRequest ? (
        <p className="py-6 text-center text-muted-foreground">لم تختاري منتجاً بعد.</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {cart.lines.map((line) => (
            <li key={line.key} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{line.product.name}</p>
                  <OptionsText line={line} />
                </div>
                <p className="shrink-0 font-semibold">
                  {line.total === null ? (
                    <span className="text-sm font-medium text-muted-foreground">حسب الطلب</span>
                  ) : (
                    <Money amount={line.total} />
                  )}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2">
                <QtyStepper
                  label={line.product.name}
                  value={line.qty}
                  onChange={(qty) => onQty(line.key, qty)}
                  className="w-36"
                />
                <div className="flex items-center gap-1">
                  {needsSheet(line.product) && (
                    <button
                      type="button"
                      className={textButton}
                      onClick={() => onEdit(line.product.id, line.key)}
                    >
                      <Pencil aria-hidden className="size-4" />
                      تعديل
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`حذف ${line.product.name}`}
                    className={`flex size-11 items-center justify-center rounded-lg text-destructive outline-none hover:bg-destructive-soft ${focusRing}`}
                    onClick={() => onRemove(line.key)}
                  >
                    <Trash2 aria-hidden className="size-5" />
                  </button>
                </div>
              </div>
            </li>
          ))}
          {photoRequest && (
            <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              <div className="flex items-start gap-3">
                {photos[0] && <LocalPhoto file={photos[0]} className="size-12 shrink-0 rounded-md border" />}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{PHOTO_REQUEST_NAME}</p>
                  <p className="line-clamp-2 text-sm break-words text-muted-foreground">
                    {photos.length > 0 ? `${countPhotos(photos.length)}: ` : ""}
                    {photoRequest.description}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-medium text-muted-foreground">حسب الطلب</p>
              </div>
              <div className="flex items-center justify-end gap-1">
                <button type="button" className={textButton} onClick={onEditPhotoRequest}>
                  <Pencil aria-hidden className="size-4" />
                  تعديل
                </button>
                <button
                  type="button"
                  aria-label={`حذف ${PHOTO_REQUEST_NAME}`}
                  className={`flex size-11 items-center justify-center rounded-lg text-destructive outline-none hover:bg-destructive-soft ${focusRing}`}
                  onClick={onRemovePhotoRequest}
                >
                  <Trash2 aria-hidden className="size-5" />
                </button>
              </div>
            </li>
          )}
        </ul>
      )}
    </SheetFrame>
  )
}
