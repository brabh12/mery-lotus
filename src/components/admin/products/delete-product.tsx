"use client"

import { Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"

import { deleteProduct } from "@/app/admin/products/actions"
import { ConfirmButton, dangerTrigger } from "@/components/admin/forms/confirm-button"

export function DeleteProduct({ id, name }: { id: string; name: string }) {
  const router = useRouter()
  return (
    <ConfirmButton
      title={`حذف «${name}»؟`}
      description="يُحذف المنتج وخياراته وصوره نهائياً. المنتج الذي سبق طلبه لا يُحذف، ويمكنكِ إخفاؤه."
      action={() => deleteProduct({ id })}
      success="حُذف المنتج"
      onSuccess={() => router.replace("/admin/products")}
      className={dangerTrigger}
    >
      <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
      حذف المنتج
    </ConfirmButton>
  )
}
