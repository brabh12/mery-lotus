"use client"

import { useLayoutEffect, useState } from "react"

import { removeItem, saveItem } from "@/app/admin/orders/actions"
import { ConfirmDialog } from "@/components/admin/forms/confirm-dialog"
import { useMutation } from "@/components/admin/orders/detail/order-context"
import { Section, SectionAction } from "@/components/admin/orders/detail/section"
import { ItemSheet } from "@/components/admin/orders/item-sheet"
import { LineRow } from "@/components/admin/orders/line-row"
import { lineFromItem, toItemInput, type DraftLine } from "@/lib/orders/lines"
import { MAX_ORDER_LINES } from "@/lib/orders/schemas"
import type { CatalogChoices, OrderItem } from "@/lib/orders/types"

type Editing = { line: DraftLine | null } | null

export function ItemsSection({ items, catalog }: { items: OrderItem[]; catalog: CatalogChoices }) {
  const { pending, mutate } = useMutation()
  const [editing, setEditing] = useState<Editing>(null)
  const [removing, setRemoving] = useState<DraftLine | null>(null)
  useLayoutEffect(
    () => () => {
      setEditing(null)
      setRemoving(null)
    },
    []
  )

  async function save(line: DraftLine) {
    const added = !editing?.line
    const saved = await mutate(
      (guarded) => saveItem({ ...guarded, item: toItemInput(line) }),
      added ? "أُضيف المنتج" : "حُفظ المنتج"
    )
    if (saved) setEditing(null)
  }

  async function remove(line: DraftLine) {
    setRemoving(null)
    const removed = await mutate(
      (guarded) => removeItem({ ...guarded, itemId: line.id }),
      "حُذف المنتج"
    )
    if (removed) setEditing(null)
  }

  const lines = items.map(lineFromItem)

  return (
    <Section
      anchor="order-items"
      title="المنتجات"
      action={
        lines.length < MAX_ORDER_LINES && (
          <SectionAction
            kind="add"
            label="إضافة منتج"
            onClick={() => setEditing({ line: null })}
          />
        )
      }
    >
      {lines.length === 0 ? (
        <p className="text-muted-foreground">لا توجد منتجات في هذه الطلبية.</p>
      ) : (
        <ul className="divide-y">
          {lines.map((line) => (
            <li key={line.id}>
              <LineRow line={line} onClick={() => setEditing({ line })} />
            </li>
          ))}
        </ul>
      )}

      <ItemSheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        catalog={catalog}
        line={editing?.line ?? null}
        stored={!!editing?.line}
        pending={pending}
        onSave={save}
        onRemove={
          editing?.line && lines.length > 1
            ? () => setRemoving(editing.line)
            : undefined
        }
      />
      <ConfirmDialog
        open={removing !== null}
        title="حذف المنتج"
        description={`هل تريدين حذف «${removing?.name ?? ""}» من الطلبية؟ سيُعاد حساب المجموع.`}
        confirmLabel="حذف المنتج"
        destructive
        onConfirm={() => removing && remove(removing)}
        onCancel={() => setRemoving(null)}
      />
    </Section>
  )
}
