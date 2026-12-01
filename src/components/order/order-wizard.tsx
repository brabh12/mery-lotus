"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowLeft, ChevronUp, CircleAlert, LoaderCircle, MessageCircle } from "lucide-react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react"
import { useForm, useWatch, type Control } from "react-hook-form"
import { toast } from "sonner"

import { confirmUploads, fetchDeliveryQuote, submitOrder, type SubmitResult } from "@/app/order/actions"
import { Money } from "@/components/money"
import { BrandHeader } from "@/components/order/brand-header"
import { blankOrder, clearDraft, freshOrder, loadDraft, saveDraft } from "@/components/order/draft"
import {
  focusFirstError,
  PHOTO_REQUEST_NAME,
  PhotoRequestCard,
  PhotoRequestFields,
  PhotoRequestSheet,
  photoRequestErrors,
  type PhotoRequestErrors,
} from "@/components/order/photo-request"
import { problemFor, type Problem, type ProblemReason } from "@/components/order/problems"
import { ProductGrid } from "@/components/order/product-grid"
import type { ProductSelection } from "@/components/order/product-sheet"
import { StepProgress, type Step } from "@/components/order/step-progress"
import { primaryButton, textButton } from "@/components/order/ui"
import { uploadFile } from "@/components/order/upload-file"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  buildCart,
  estimateDeposit,
  estimateReadyDate,
  lineKey,
  pruneLines,
  withPhotoRequest,
} from "@/lib/order/pricing"
import { countPieces } from "@/lib/order/text"
import { useShopToday } from "@/lib/order/use-shop-today"
import type { DeliveryQuote, PublicCatalog } from "@/lib/rpc-types"
import {
  customerSchema,
  deliverySchema,
  MAX_LINES,
  MAX_QTY,
  orderSchema,
  type OrderLineValues,
  type OrderValues,
  type ValidOrder,
} from "@/lib/schemas/order"
import { uploadMimeType, type UploadKind } from "@/lib/uploads"
import { whatsappUrl } from "@/lib/whatsapp"

function StepLoading() {
  return (
    <div className="flex flex-col gap-4" role="status">
      <span className="sr-only">جارٍ التحميل…</span>
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  )
}

// Sheets and steps 2 and 3 are downloaded when first needed: the product list is what must
// open fast.
const loadProductSheet = () => import("@/components/order/product-sheet")
const loadCartSheet = () => import("@/components/order/cart-sheet")
const ProductSheet = dynamic(() => loadProductSheet().then((m) => m.ProductSheet))
const CartSheet = dynamic(() => loadCartSheet().then((m) => m.CartSheet))
const loadStepInfo = () => import("@/components/order/step-info")
const loadStepSummary = () => import("@/components/order/step-summary")
const StepInfo = dynamic(() => loadStepInfo().then((m) => m.StepInfo), { loading: StepLoading })
const StepSummary = dynamic(() => loadStepSummary().then((m) => m.StepSummary), {
  loading: StepLoading,
})

const TITLES = ["ماذا تودّين أن تطلبي؟", "معلوماتكِ", "مراجعة الطلبية"] as const

type Catalog = PublicCatalog & { settings: NonNullable<PublicCatalog["settings"]> }
type Sending =
  | { phase: "order" }
  | { phase: "upload"; progress: number; files: number }
  | { phase: "done"; href: string }
  | null
type Sheet = { productId: string; editKey: string | null; open: boolean; seq: number }

// Summary values are watched here so that typing on step 2 does not re-render the whole form.
function SummaryStep({
  control,
  ...props
}: Omit<ComponentProps<typeof StepSummary>, "values"> & {
  control: Control<OrderValues, unknown, ValidOrder>
}) {
  const values = useWatch({ control }) as OrderValues
  return <StepSummary values={values} {...props} />
}

export function OrderWizard({ catalog: served }: { catalog: Catalog }) {
  const today = useShopToday(served.today)
  const catalog = useMemo(
    () => (today === served.today ? served : { ...served, today }),
    [served, today]
  )
  const router = useRouter()
  const form = useForm<OrderValues, unknown, ValidOrder>({
    resolver: zodResolver(orderSchema),
    defaultValues: blankOrder(),
    mode: "onTouched",
    shouldFocusError: false,
  })
  const { control } = form
  const items = useWatch({ control, name: "items" })
  const eventDate = useWatch({ control, name: "wedding.event_date" })
  const wilayaCode = useWatch({ control, name: "delivery.wilaya_code" })
  const deliveryType = useWatch({ control, name: "delivery.type" })
  const photoRequest = useWatch({ control, name: "photo_request" })
  const photosOn = catalog.settings.photo_requests_enabled
  // No product to show (catalog hidden or empty): step 1 is the photo request itself.
  const photoOnly = photosOn && catalog.products.length === 0
  const cart = withPhotoRequest(
    buildCart(items, catalog.products),
    photoRequest !== null,
    catalog.settings
  )

  const [step, setStep] = useState<Step>(1)
  const [ready, setReady] = useState(false) // the saved draft has been restored
  const [restored, setRestored] = useState(false)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [cartUsed, setCartUsed] = useState(false) // the cart sheet exists once asked for
  const [reference, setReference] = useState<File | null>(null)
  const [photos, setPhotos] = useState<File[]>([])
  const [photoErrors, setPhotoErrors] = useState<PhotoRequestErrors>({})
  const [photoSheet, setPhotoSheet] = useState<{ open: boolean; seq: number } | null>(null)
  const [receipt, setReceipt] = useState<File | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [sending, setSending] = useState<Sending>(null)
  const [quoted, setQuoted] = useState<{ key: string; quote: DeliveryQuote } | null>(null)

  const stepRef = useRef<Step>(1)
  const finished = useRef(false) // order sent: stop saving the draft
  const busy = useRef(false)
  const honeypot = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const alert = useRef<HTMLDivElement>(null)

  // An empty cart always shows the products, whatever the history or the draft says.
  const shown: Step = cart.count === 0 ? 1 : step
  const previousStep = useRef<Step>(shown)

  const showStep = useCallback((next: Step) => {
    stepRef.current = next
    setStep(next)
    setRestored(false)
  }, [])

  const restore = useEffectEvent(() => {
    finished.current = false
    const draft = loadDraft(catalog)
    const values = draft?.values ?? freshOrder()
    let target = draft?.step ?? 1
    const detailsValid =
      customerSchema.safeParse(values.customer).success &&
      deliverySchema.safeParse(values.delivery).success
    if (target === 3 && !detailsValid) target = 2
    if (photoOnly && values.photo_request === null) values.photo_request = { description: "" }
    form.reset(values)
    showStep(target)
    setRestored(draft !== null && (values.items.length > 0 || !!values.photo_request?.description))
    setReady(true)
  })

  // Runs on mount, and again when Next shows this preserved page after the success page.
  useEffect(() => {
    // localStorage is unknown to the server render, so it can only be applied after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    restore()
    return form.subscribe({
      formState: { values: true },
      callback: ({ values }) => {
        if (!finished.current) saveDraft(values as OrderValues, stepRef.current)
      },
    })
  }, [form])

  // A refreshed catalog may no longer offer something already in the cart.
  useEffect(() => {
    if (!ready) return
    const current = form.getValues("items")
    const kept = pruneLines(current, catalog.products)
    if (kept.length !== current.length) form.setValue("items", kept)
  }, [catalog.products, ready, form])

  // A refreshed catalog may also switch photo requests on or off, or hide the products.
  useEffect(() => {
    if (!ready) return
    const request = form.getValues("photo_request")
    // Photos left in memory are ignored without a request (the sheet starts empty).
    // An untouched request left over from the photo-only form is not a request.
    const blank = !!request && !request.description.trim() && photos.length === 0
    if ((!photosOn && request) || (!photoOnly && blank)) {
      form.setValue("photo_request", null)
    } else if (photoOnly && !request) {
      form.setValue("photo_request", { description: "" })
    }
  }, [photosOn, photoOnly, ready, form, photos.length])

  useLayoutEffect(
    () => () => {
      setSheet(null)
      setPhotoSheet(null)
      setCartOpen(false)
      if (!finished.current) return
      setSending(null)
      setReceipt(null)
      setReference(null)
      setPhotos([])
      setPhotoErrors({})
      setProblem(null)
      setAttempt(0)
    },
    []
  )

  // The phone's back button (or swipe) moves between steps instead of leaving the form.
  useEffect(() => {
    function onPopState(event: PopStateEvent) {
      const saved = (event.state as { mlStep?: unknown } | null)?.mlStep
      showStep(saved === 2 || saved === 3 ? saved : 1)
      setSheet(null)
      setPhotoSheet(null)
      setCartOpen(false)
    }
    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [showStep])

  useEffect(() => {
    if (previousStep.current === shown) return
    previousStep.current = shown
    if (ready) saveDraft(form.getValues(), shown)
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [shown, ready, form])

  useEffect(() => {
    if (!problem) return
    alert.current?.scrollIntoView({ block: "center" })
    alert.current?.focus({ preventScroll: true })
  }, [problem])

  // Fetch the sheets once the page is quiet, or at the first touch, whichever comes first.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const warm = () => {
      // A failure here is retried when the sheet opens.
      void Promise.all([loadProductSheet(), loadCartSheet()]).catch(() => {})
    }
    const later = () => {
      timer = setTimeout(warm, 2000)
    }
    window.addEventListener("pointerdown", warm, { once: true, passive: true })
    if (document.readyState === "complete") later()
    else window.addEventListener("load", later, { once: true })
    return () => {
      clearTimeout(timer)
      window.removeEventListener("pointerdown", warm)
      window.removeEventListener("load", later)
    }
  }, [])

  const hasItems = cart.count > 0
  useEffect(() => {
    if (!hasItems) return
    // Warm the next chunk; a failure here is retried when the step opens.
    void (shown === 1 ? loadStepInfo() : loadStepSummary()).catch(() => {})
  }, [hasItems, shown])

  const quoteKey = `${wilayaCode}:${deliveryType}`
  useEffect(() => {
    if (shown !== 3 || wilayaCode === null || !deliveryType) return
    let cancelled = false
    fetchDeliveryQuote(wilayaCode, deliveryType)
      .catch(() => null)
      .then((quote) => {
        if (!cancelled && quote) {
          setQuoted({ key: `${wilayaCode}:${deliveryType}`, quote })
        }
      })
    return () => {
      cancelled = true
    }
  }, [shown, wilayaCode, deliveryType])

  const wilaya = catalog.wilayas.find((w) => w.code === wilayaCode)
  const catalogFee = deliveryType ? (wilaya?.[`${deliveryType}_fee`] ?? null) : null
  const fee = quoted?.key === quoteKey ? quoted.quote.fee : catalogFee
  const deposit = estimateDeposit(catalog.settings, cart)
  // The running total includes delivery as soon as the fee is known, and says so.
  const barFee = shown > 1 ? (fee ?? null) : null

  function goTo(next: Step) {
    if (next === shown) return
    showStep(next)
    window.history.pushState({ mlStep: next }, "")
  }

  function goBack() {
    setProblem(null)
    const saved = (window.history.state as { mlStep?: number } | null)?.mlStep
    if (saved === shown) window.history.back()
    else showStep((shown - 1) as Step)
  }

  const setItems = (next: OrderLineValues[]) =>
    form.setValue("items", next, { shouldDirty: true })

  function changeQty(key: string, qty: number) {
    setItems(
      form.getValues("items").map((line) => (lineKey(line) === key ? { ...line, qty } : line))
    )
  }

  function removeLine(key: string) {
    const before = form.getValues("items")
    const index = before.findIndex((line) => lineKey(line) === key)
    if (index < 0) return
    const removed = before[index]
    setItems(before.filter((_, i) => i !== index))
    toast("حُذف المنتج من طلبيتكِ.", {
      action: {
        label: "تراجع",
        onClick: () => {
          const now = form.getValues("items")
          if (now.some((line) => lineKey(line) === key)) return
          setItems([...now.slice(0, index), removed, ...now.slice(index)])
        },
      },
    })
  }

  function openPhotoSheet() {
    setCartOpen(false)
    setPhotoSheet((previous) => ({ open: true, seq: (previous?.seq ?? 0) + 1 }))
  }

  function removePhotoRequest() {
    const previous = { request: form.getValues("photo_request"), photos }
    form.setValue("photo_request", null, { shouldDirty: true })
    setPhotos([])
    toast("حُذف طلب الصورة من طلبيتكِ.", {
      action: {
        label: "تراجع",
        onClick: () => {
          form.setValue("photo_request", previous.request, { shouldDirty: true })
          setPhotos(previous.photos)
        },
      },
    })
  }

  // Adds a line, or replaces the one being edited; identical choices share one line.
  function placeLine(line: OrderLineValues, replacing: string | null) {
    const current = form.getValues("items")
    const replaced = current.findIndex((l) => lineKey(l) === replacing)
    const rest = current.filter((_, i) => i !== replaced)
    const twin = rest.findIndex((l) => lineKey(l) === lineKey(line))
    if (twin >= 0) {
      setItems(
        rest.map((l, i) =>
          i === twin ? { ...l, qty: Math.min(MAX_QTY, l.qty + line.qty) } : l
        )
      )
    } else if (rest.length >= MAX_LINES - (form.getValues("photo_request") ? 1 : 0)) {
      toast.error("بلغتِ الحد الأقصى من المنتجات في طلبية واحدة.")
    } else {
      const at = replaced >= 0 ? replaced : rest.length
      setItems([...rest.slice(0, at), line, ...rest.slice(at)])
    }
  }

  function openSheet(productId: string, editKey: string | null = null) {
    const product = catalog.products.find((p) => p.id === productId)
    // There is one event per order, so a wedding product is edited rather than added twice.
    const existing = product?.is_wedding
      ? cart.lines.find((line) => line.product.id === productId)?.key
      : undefined
    setCartOpen(false)
    setSheet((previous) => ({
      productId,
      editKey: editKey ?? existing ?? null,
      open: true,
      seq: (previous?.seq ?? 0) + 1,
    }))
  }

  const closeSheet = () => setSheet((current) => current && { ...current, open: false })

  function saveSelection({ line, wedding, reference: photo }: ProductSelection) {
    placeLine(line, sheet?.editKey ?? null)
    if (wedding) {
      form.setValue("wedding", wedding, { shouldDirty: true })
      setReference(photo)
    }
    closeSheet()
  }

  function startOver() {
    const previous = form.getValues()
    const fresh = freshOrder()
    if (photoOnly) fresh.photo_request = { description: "" }
    form.reset(fresh)
    clearDraft()
    setReference(null)
    setReceipt(null)
    setPhotos([])
    setPhotoErrors({})
    showStep(1)
    toast("بدأنا طلبية جديدة.", {
      action: {
        label: "تراجع",
        onClick: () => {
          form.reset(previous)
          saveDraft(previous, 1)
        },
      },
    })
  }

  function fail(reason: ProblemReason) {
    const next = problemFor(reason, contact !== null)
    setSending(null)
    setProblem(next)
    if (next.refresh) router.refresh()
    if (next.step) goTo(next.step)
  }

  async function send(): Promise<void> {
    const values = form.getValues()
    // A photo request travels with its photos (a restored draft has lost them).
    if (values.photo_request && photos.length === 0) {
      goTo(1)
      return void checkPhotoRequest()
    }
    const files: { kind: UploadKind; file: File }[] = []
    if (deposit > 0 && receipt) files.push({ kind: "deposit_receipt", file: receipt })
    if (cart.isWedding && reference) files.push({ kind: "reference", file: reference })
    if (values.photo_request) {
      for (const file of photos) files.push({ kind: "request_photo", file })
    }

    setSending({ phase: "order" })
    let result: SubmitResult
    try {
      result = await submitOrder({
        ...values,
        honeypot: honeypot.current?.value ?? "",
        uploads: files.map(({ kind, file }) => ({
          kind,
          type: uploadMimeType(file),
          size: file.size,
        })),
      })
    } catch {
      return fail("network")
    }
    if (!result.ok) return fail(result.reason)

    // The order is saved. A file that fails now is asked for again on WhatsApp.
    const sent: { kind: UploadKind; path: string }[] = []
    for (const [position, target] of result.uploads.entries()) {
      const entry = files[target.index]
      if (!entry || entry.kind !== target.kind) continue
      const ok = await uploadFile(target.url, entry.file, uploadMimeType(entry.file), (done) =>
        setSending({
          phase: "upload",
          progress: (position + done) / result.uploads.length,
          files: result.uploads.length,
        })
      )
      if (ok) sent.push({ kind: target.kind, path: target.path })
    }
    const confirmed = sent.length
      ? await confirmUploads({
          idempotency_key: values.idempotency_key,
          uploads: sent,
        }).catch(() => [])
      : []

    finished.current = true
    clearDraft()
    const failed = confirmed.length < files.length ? "&upload=failed" : ""
    // Lets the success page tell when only some of the photos arrived.
    const sentPhotos = values.photo_request ? `&photos=${photos.length}` : ""
    const href = `/order/success?ref=${encodeURIComponent(result.ref)}${failed}${sentPhotos}`
    setSending({ phase: "done", href })
    router.replace(href)
  }

  function photoRequestReady(): boolean {
    const request = form.getValues("photo_request")
    if (!request) return true
    const found = photoRequestErrors(request.description, photos)
    return !found.photos && !found.description
  }

  // True when the photo request (if any) is complete. Otherwise shows what is missing: inline
  // when it is the whole step, in its sheet when the catalog is shown.
  function checkPhotoRequest(): boolean {
    const request = form.getValues("photo_request")
    if (!request) return true
    const found = photoRequestErrors(request.description, photos)
    if (!found.photos && !found.description) return true
    if (photoOnly) {
      setPhotoErrors(found)
      requestAnimationFrame(() => focusFirstError("photo-request", found))
    } else {
      openPhotoSheet()
    }
    return false
  }

  async function next() {
    if (busy.current) return
    setProblem(null)
    // Wedding orders need the event date before anything else.
    const undated = !eventDate && cart.lines.find((line) => line.product.is_wedding)
    if (shown === 1) {
      if (!checkPhotoRequest()) return
      if (undated) openSheet(undated.product.id, undated.key)
      else goTo(2)
      return
    }

    busy.current = true
    try {
      if (shown === 2) {
        // Back / forward can reach this step after a reload lost the photos.
        if (!photoRequestReady()) {
          goTo(1)
          checkPhotoRequest()
          return
        }
        if (await form.trigger(["customer", "delivery", "notes"])) {
          setAttempt(0)
          goTo(3)
        } else {
          setAttempt((n) => n + 1)
        }
        return
      }
      if (undated) {
        goTo(1)
        openSheet(undated.product.id, undated.key)
        return
      }
      await form.handleSubmit(send, (errors) => {
        if (errors.items || errors.photo_request) {
          goTo(1)
          checkPhotoRequest()
        }
        else {
          setAttempt((n) => n + 1)
          goTo(2)
        }
      })()
    } finally {
      busy.current = false
    }
  }

  const sheetProduct = catalog.products.find((p) => p.id === sheet?.productId)
  const editing = sheet?.editKey
    ? (items.find((line) => lineKey(line) === sheet.editKey) ?? null)
    : null
  const contact = whatsappUrl(catalog.settings.whatsapp_number)

  return (
    <>
      <main
        data-order-form
        inert={sending !== null}
        className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 p-4 pb-32 md:p-6 md:pb-32"
      >
        {/* Keeps focused fields above the fixed bar; icon stroke per docs/DESIGN.md. */}
        <style>{`html:has([data-order-form]){scroll-padding-block:1rem 7rem}
html:has([data-order-form]) .lucide{stroke-width:1.75}`}</style>

        {shown === 1 ? (
          <BrandHeader shopName={catalog.settings.shop_name} />
        ) : (
          <div className="flex items-center justify-between gap-3">
            <button type="button" className={`${textButton} -ms-2 text-base`} onClick={goBack}>
              <ArrowLeft aria-hidden className="size-5 rtl:-scale-x-100" />
              رجوع
            </button>
            <p className="font-semibold">
              <bdi>{catalog.settings.shop_name}</bdi>
            </p>
          </div>
        )}

        <StepProgress step={shown} first={photoOnly ? "الصورة" : undefined} />

        <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">
          {TITLES[shown - 1]}
        </h1>

        {restored && (
          <p className="-mt-3 flex flex-wrap items-center justify-between gap-x-3 rounded-xl bg-muted py-1 ps-4 pe-2 text-sm">
            استرجعنا طلبيتكِ المحفوظة.
            <button type="button" className={textButton} onClick={startOver}>
              البدء من جديد
            </button>
          </p>
        )}

        {problem && (
          <div
            ref={alert}
            role="alert"
            tabIndex={-1}
            className="flex flex-col gap-2 rounded-xl border border-destructive bg-destructive-soft p-4 text-destructive-soft-foreground outline-none"
          >
            <p className="flex items-start gap-2">
              <CircleAlert aria-hidden className="mt-1 size-5 shrink-0" />
              {problem.message}
            </p>
            {problem.contact && contact && (
              <a href={contact} target="_blank" rel="noopener noreferrer" className={textButton}>
                <MessageCircle aria-hidden className="size-4" />
                مراسلتنا على واتساب
              </a>
            )}
          </div>
        )}

        {shown === 1 && photoOnly && photoRequest && (
          <section aria-label="طلب بالصورة" className="-mt-2 flex flex-col gap-5">
            <p className="text-muted-foreground">
              أرسلي صورة المنتج الذي أعجبكِ مع وصف قصير، ونرسل لكِ سعره قبل التحضير.
            </p>
            <PhotoRequestFields
              idPrefix="photo-request"
              description={photoRequest.description}
              photos={photos}
              errors={photoErrors}
              onDescription={(description) => {
                form.setValue("photo_request", { description }, { shouldDirty: true })
                setPhotoErrors((current) => ({ ...current, description: undefined }))
              }}
              onPhotos={(next) => {
                setPhotos(next)
                setPhotoErrors((current) => ({ ...current, photos: undefined }))
              }}
            />
          </section>
        )}
        {shown === 1 && !photoOnly && photosOn && (
          <PhotoRequestCard
            request={photoRequest}
            photos={photos}
            onOpen={openPhotoSheet}
            onRemove={removePhotoRequest}
          />
        )}
        {shown === 1 && !photoOnly && (
          <ProductGrid
            catalog={catalog}
            cart={cart}
            onOpen={openSheet}
            onQuickAdd={(productId) =>
              placeLine({ product_id: productId, qty: 1, option_ids: [] }, null)
            }
            onQty={changeQty}
            onRemove={removeLine}
          />
        )}
        {shown === 2 && <StepInfo form={form} wilayas={catalog.wilayas} attempt={attempt} />}
        {shown === 3 && (
          <>
            <SummaryStep
              control={control}
              cart={cart}
              settings={catalog.settings}
              wilayaName={wilaya?.name ?? ""}
              fee={fee}
              deposit={deposit}
              readyDate={estimateReadyDate(catalog.today, catalog.settings, cart, eventDate)}
              receipt={receipt}
              onReceipt={setReceipt}
              photos={photos}
              onEdit={goTo}
            />
          </>
        )}

        {/* Honeypot: people never see or reach it, form-filling bots do. */}
        <div aria-hidden="true" className="sr-only">
          <input ref={honeypot} type="text" name="ml_extra" tabIndex={-1} autoComplete="off" />
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 bg-card pb-[env(safe-area-inset-bottom)] shadow-bar">
        <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3">
          {sending ? (
            <p role="status" className="min-w-0 flex-1 text-sm">
              {sending.phase === "upload" ? (
                <>
                  سُجّلت طلبيتكِ. جارٍ رفع {sending.files > 1 ? "الملفات" : "الملف"}{" "}
                  <bdi dir="ltr" className="tabular-nums">
                    {Math.round(sending.progress * 100)}%
                  </bdi>
                  <progress
                    className="block h-1 w-full accent-primary"
                    max={1}
                    value={sending.progress}
                    aria-label="تقدّم رفع الملف"
                  />
                </>
              ) : sending.phase === "done" ? (
                // A plain link in case the connection drops before the next page opens.
                <>
                  سُجّلت طلبيتكِ.
                  <a href={sending.href} className={textButton}>
                    عرضها
                  </a>
                </>
              ) : (
                "لحظات من فضلكِ."
              )}
            </p>
          ) : cart.count === 0 ? (
            <p className="flex-1 text-sm text-muted-foreground">
              {photosOn ? "اختاري منتجاً أو أرسلي صورة." : "لم تختاري منتجاً بعد."}
            </p>
          ) : photoOnly ? (
            // The request is the whole order and is on the page: no cart to open.
            <p className="flex min-h-12 min-w-24 flex-col justify-center px-2">
              <span className="text-xs text-muted-foreground">{PHOTO_REQUEST_NAME}</span>
              <span className="font-semibold">حسب الطلب</span>
            </p>
          ) : (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => {
                setCartUsed(true)
                setCartOpen(true)
              }}
              className="flex min-h-12 min-w-24 flex-col items-start justify-center rounded-lg px-2 text-start outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                {countPieces(cart.count)}
                {cart.hasPriced && barFee !== null && "، مع التوصيل"}
                <ChevronUp aria-hidden className="size-3.5" />
              </span>
              <span className="font-semibold">
                {cart.hasPriced ? (
                  <Money amount={cart.subtotal + (barFee ?? 0)} />
                ) : (
                  "حسب الطلب"
                )}
              </span>
              <span className="sr-only">، عرض طلبيتكِ</span>
            </button>
          )}
          <Button
            type="button"
            className={`${primaryButton} ${cart.count === 0 || sending ? "" : "flex-1"} min-w-36`}
            disabled={!ready || cart.count === 0 || sending !== null}
            onClick={() => void next()}
          >
            {sending ? (
              <>
                <LoaderCircle aria-hidden className="animate-spin" />
                جارٍ إرسال الطلبية…
              </>
            ) : shown === 3 ? (
              "إرسال الطلبية"
            ) : (
              "متابعة"
            )}
          </Button>
        </div>
      </div>

      {cartUsed && (
        <CartSheet
          open={cartOpen}
          cart={cart}
          photoRequest={photoOnly ? null : photoRequest}
          photos={photos}
          onClose={() => setCartOpen(false)}
          onQty={changeQty}
          onRemove={removeLine}
          onEdit={openSheet}
          onEditPhotoRequest={openPhotoSheet}
          onRemovePhotoRequest={removePhotoRequest}
        />
      )}
      {photoSheet && (
        <PhotoRequestSheet
          key={photoSheet.seq}
          open={photoSheet.open}
          editing={photoRequest !== null}
          description={photoRequest?.description ?? ""}
          photos={photoRequest ? photos : []}
          onClose={() => setPhotoSheet((current) => current && { ...current, open: false })}
          onSave={({ description, photos: picked }) => {
            form.setValue("photo_request", { description }, { shouldDirty: true })
            setPhotos(picked)
            setPhotoSheet((current) => current && { ...current, open: false })
          }}
        />
      )}
      {sheet && sheetProduct && (
        <ProductSheet
          key={sheet.seq}
          open={sheet.open}
          product={sheetProduct}
          editing={editing}
          today={catalog.today}
          wedding={form.getValues("wedding")}
          reference={reference}
          onClose={closeSheet}
          onSave={saveSelection}
        />
      )}
    </>
  )
}
