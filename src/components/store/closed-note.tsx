import { clientText } from "@/lib/client-text"

// While the shop takes no orders, on the pages where products are browsed.
export function ClosedNote({ message }: { message: string | null }) {
  return (
    <p role="note" className="rounded-xl border bg-card p-4 whitespace-pre-line">
      {clientText(message) ?? "نعتذر منكِ، استقبال الطلبيات متوقف مؤقتاً."}
    </p>
  )
}
