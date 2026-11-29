"use client"

import { ChevronDown, Plus, SlidersHorizontal, Tags, X } from "lucide-react"
import Form from "next/form"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { EmptyState } from "@/components/admin/empty-state"
import { ExpenseCategoriesSheet, type ExpenseCategoryRow } from "@/components/admin/expenses/category-sheet"
import { ExpenseRow, MonthGroup, type ExpenseMonth } from "@/components/admin/expenses/expense-row"
import { ExpenseSheet, type WorkshopOption } from "@/components/admin/expenses/expense-sheet"
import { NativeSelect } from "@/components/admin/forms/controls"
import { PageHeader } from "@/components/admin/page-header"
import { SearchInput } from "@/components/admin/search-input"
import { control, outlineButton, primaryButton, textButton } from "@/components/order/ui"
import { Money } from "@/components/money"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { countExpenses } from "@/lib/admin/count"
import { EXPENSE_LIST_LIMIT, hasExpenseFilters, type ExpenseFilters } from "@/lib/expenses/filters"
import type { ExpenseRecord } from "@/lib/expenses/queries"
import { cn } from "@/lib/utils"

export type ExpensesScreenProps = {
  groups: ExpenseMonth[]
  shownCount: number
  shownTotal: number
  monthLabel: string
  monthTotal: number
  monthCount: number
  categories: ExpenseCategoryRow[]
  workshops: WorkshopOption[]
  filters: ExpenseFilters
  truncated: boolean
  initialNew: boolean // the "+" sheet's route: the add form opens at once
}

export function ExpensesScreen({
  groups,
  shownCount,
  shownTotal,
  monthLabel,
  monthTotal,
  monthCount,
  categories,
  workshops,
  filters,
  truncated,
  initialNew,
}: ExpensesScreenProps) {
  const router = useRouter()
  // null: closed. "new": adding. Otherwise the expense being edited.
  const [editing, setEditing] = useState<ExpenseRecord | "new" | null>(initialNew ? "new" : null)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const filtered = hasExpenseFilters(filters)

  // Opened from "+", the add form has its own address: leaving it returns to the list.
  function closeSheet() {
    setEditing(null)
    if (initialNew) router.replace("/admin/expenses")
  }

  const addButton = (
    <Button type="button" className={cn(primaryButton, "gap-2")} onClick={() => setEditing("new")}>
      <Plus className="size-5" strokeWidth={1.75} aria-hidden />
      مصروف جديد
    </Button>
  )

  return (
    <div className="max-w-2xl lg:max-w-4xl">
      <PageHeader title="المصاريف" back={{ href: "/admin/more", label: "المزيد" }} />

      <div className="mb-6 flex flex-col gap-4 rounded-2xl border bg-card p-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">مصاريف {monthLabel}</p>
          <p className="text-3xl font-semibold leading-snug">
            <Money amount={monthTotal} />
          </p>
          <p className="text-sm text-muted-foreground">{countExpenses(monthCount)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {addButton}
          <Button
            type="button"
            variant="outline"
            className={cn(outlineButton, "gap-2")}
            onClick={() => setCategoriesOpen(true)}
          >
            <Tags className="size-5" strokeWidth={1.75} aria-hidden />
            الفئات
          </Button>
        </div>
      </div>

      {groups.length === 0 && !filtered ? null : (
        <Form
          // Next keeps visited pages alive: new filters start the fields afresh.
          key={JSON.stringify(filters)}
          action="/admin/expenses"
          role="search"
          className="mb-6 flex flex-col gap-2"
        >
          <div className="flex gap-2">
            <SearchInput
              name="q"
              aria-label="البحث بالمورّد أو الملاحظة"
              placeholder="المورّد أو الملاحظة"
              defaultValue={filters.q}
              maxLength={80}
              className="flex-1"
            />
            <Button type="submit" variant="outline" className={cn(outlineButton, "shrink-0 px-4")}>
              بحث
            </Button>
          </div>
          <details className="group" open={Boolean(filters.category || filters.from || filters.to)}>
            <summary className={cn(textButton, "-ms-2 w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
              <SlidersHorizontal className="size-4" strokeWidth={1.75} aria-hidden />
              تصفية حسب الفئة والتاريخ
              <ChevronDown className="size-4 group-open:rotate-180" strokeWidth={1.75} aria-hidden />
            </summary>
            <div className="mt-2 grid grid-cols-1 gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-3">
              <label className="flex flex-col gap-2 text-sm font-medium">
                الفئة
                <NativeSelect name="category" defaultValue={filters.category} className="font-normal">
                  <option value="">كل الفئات</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                      {category.active ? "" : " (موقوفة)"}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className="flex min-w-0 flex-col gap-2 text-sm font-medium">
                من تاريخ
                <Input type="date" name="from" dir="ltr" defaultValue={filters.from} className={cn(control, "min-w-0 font-normal")} />
              </label>
              <label className="flex min-w-0 flex-col gap-2 text-sm font-medium">
                إلى تاريخ
                <Input type="date" name="to" dir="ltr" defaultValue={filters.to} className={cn(control, "min-w-0 font-normal")} />
              </label>
              <Button type="submit" className={cn(primaryButton, "sm:col-span-3")}>
                عرض النتائج
              </Button>
            </div>
          </details>
          {filtered ? (
            <Link href="/admin/expenses" className={cn(textButton, "-ms-2 w-fit")}>
              <X className="size-4" strokeWidth={1.75} aria-hidden />
              مسح البحث والتصفية
            </Link>
          ) : null}
        </Form>
      )}

      {groups.length === 0 ? (
        filtered ? (
          <p className="rounded-2xl border bg-card px-4 py-8 text-center text-muted-foreground">
            لا توجد مصاريف تطابق التصفية.
          </p>
        ) : (
          <EmptyState
            title="ستظهر مصاريفكِ هنا"
            description="سجّلي كل مصروف مع فئته وتاريخه، ويظهر مجموع كل شهر في الأعلى."
          />
        )
      ) : (
        <>
          {filtered ? (
            <p className="mb-2 text-sm text-muted-foreground">
              المعروض: {countExpenses(shownCount)}، المجموع <Money amount={shownTotal} className="font-semibold text-foreground" />
            </p>
          ) : null}
          {groups.map((month) => (
            <MonthGroup key={month.key} month={month}>
              <ul className="flex flex-col gap-2">
                {month.rows.map((expense) => (
                  <ExpenseRow key={expense.id} expense={expense} onOpen={() => setEditing(expense)} />
                ))}
              </ul>
            </MonthGroup>
          ))}
          {truncated ? (
            <p className="mt-6 text-center text-sm text-muted-foreground">
              تعرض الشاشة أحدث {EXPENSE_LIST_LIMIT} مصروفاً. ضيّقي التصفية لرؤية الباقي.
            </p>
          ) : null}
        </>
      )}

      {editing ? (
        <ExpenseSheet
          expense={editing === "new" ? null : editing}
          categories={categories}
          workshops={workshops}
          onClose={closeSheet}
        />
      ) : null}
      {categoriesOpen ? (
        <ExpenseCategoriesSheet categories={categories} onClose={() => setCategoriesOpen(false)} />
      ) : null}
    </div>
  )
}
