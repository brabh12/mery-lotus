import { ChevronLeft, PackageCheck } from "lucide-react"

import { Money } from "@/components/money"
import { formatNumber } from "@/lib/format"
import type { DraftLine } from "@/lib/orders/lines"

// A line of the order; tapping it opens the item sheet.
export function LineRow({ line, onClick }: { line: DraftLine; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-14 w-full items-center gap-2 rounded-lg py-2 text-start hover:bg-accent"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-medium wrap-anywhere">{line.name}</span>
        {line.options_text && (
          <span className="block text-sm text-muted-foreground">{line.options_text}</span>
        )}
        <span className="block text-sm text-muted-foreground tabular-nums">
          الكمية: <bdi dir="ltr">{formatNumber(line.qty)}</bdi>
          {!line.unpriced && (
            <>
              ، سعر القطعة: <Money amount={line.display_price} />
              {line.list_price !== null && (
                <>
                  {" "}
                  <s>
                    <span className="sr-only">قبل التخفيض </span>
                    <Money amount={line.list_price} />
                  </s>
                </>
              )}
            </>
          )}
        </span>
        {line.promotion_name && (
          <span className="block text-sm text-muted-foreground">ضمن «{line.promotion_name}»</span>
        )}
        {line.stock_taken > 0 && (
          <span className="flex items-center gap-1.5 text-sm text-success">
            <PackageCheck aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
            من القطع الجاهزة
          </span>
        )}
      </span>
      <span className="shrink-0 text-end">
        {line.unpriced ? (
          <span className="text-sm text-info">بانتظار التسعير</span>
        ) : (
          <Money amount={line.display_price * line.qty} className="font-semibold" />
        )}
      </span>
      <ChevronLeft aria-hidden className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
      <span className="sr-only">تعديل</span>
    </button>
  )
}
