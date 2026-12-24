"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowLeft, CircleAlert, LoaderCircle, MessageCircle } from "lucide-react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
} from "react"
import { useForm, useWatch, type Control } from "react-hook-form"
import { toast } from "sonner"

import { confirmUploads, fetchDeliveryQuote, submitOrder, type SubmitResult } from "@/app/order/actions"
import { Money } from "@/components/money"
import { PondStrip } from "@/components/backdrop"
import { LotusMark } from "@/components/lotus-mark"
import { BrandHeader } from "@/components/order/brand-header"
import { CartSkeleton } from "@/components/order/cart-skeleton"
import { CartLines, CartTotals, EmptyCart } from "@/components/order/cart-step"
import { CouponField } from "@/components/order/coupon-field"
import {
  blankOrder,
  clearDraft,
  finishDraft,
  readSent,
  writeSent,
  freshOrder,
  loadDraft,
  onOtherTab,
  readDraft,
  saveDraft,
  updateDraftLines,
} from "@/components/order/draft"
import {
  focusFirstError,
  PHOTO_REQUEST_NAME,
  PhotoRequestCard,
  PhotoRequestFields,
  PhotoRequestSheet,
  photoRequestErrors,
  type PhotoRequestErrors,
} from "@/components/order/photo-request"
import {
  isCouponRefusal,
  problemFor,
  soldOutProblem,
  type Problem,
  type ProblemReason,
} from "@/components/order/problems"
import type { ProductSelection } from "@/components/order/product-sheet"
import { ProductSheet } from "@/components/order/product-sheet"
import { StepProgress, type Step } from "@/components/order/step-progress"
import { focusRing, primaryButton, textButton } from "@/components/order/ui"
import { uploadFile } from "@/components/order/upload-file"
import { useCoupon } from "@/components/order/use-coupon"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { mergeLine } from "@/lib/cart/store"
import type { CachedCatalog } from "@/lib/catalog"
import {
  buildCart,
  estimateDeposit,
  estimateReadyDate,
  lineKey,
  pruneLines,
  withPhotoRequest,
  type CartLine,
} from "@/lib/order/pricing"
import { countPieces } from "@/lib/order/text"
import { useNow } from "@/lib/order/use-now"
import { useShopToday } from "@/lib/order/use-shop-today"
import type { DeliveryQuote } from "@/lib/rpc-types"
import {
  customerSchema,
  deliverySchema,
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

// Steps 2 and 3 are downloaded when first needed: the cart must open fast. Always with `loading`:
// without it the whole form suspends, and its layout cleanup closes whatever was just opened.
const loadStepInfo = () => import("@/components/order/step-info")
const loadStepSummary = () => import("@/components/order/step-summary")
const StepInfo = dynamic(() => loadStepInfo().then((m) => m.StepInfo), { loading: StepLoading })
const StepSummary = dynamic(() => loadStepSummary().then((m) => m.StepSummary), {
  loading: StepLoading,
})

const TITLES = ["سلتكِ", "معلوماتكِ", "مراجعة الطلبية"] as const

type Catalog = CachedCatalog & { settings: NonNullable<CachedCatalog["settings"]> }
type Sending =
  | { phase: "order" }
  | { phase: "upload"; progress: number; files: number }
  | { phase: "done"; href: string }
  | null
type Sheet = { productId: string; editKey: string; open: boolean; seq: number }

// True until /order is left, when it is also the address the page was loaded at. Only then does the
// draft reopen on its step: coming from the store, "السلة" always means the cart.
let landing = true
function landedOnOrder(): boolean {
  const [entry] = performance.getEntriesByType("navigation")
  return landing && !!entry && new URL(entry.name).pathname === "/order"
}

function historyStep(): Step | null {
  const saved = (window.history.state as { mlStep?: unknown } | null)?.mlStep
  return saved === 2 || saved === 3 ? saved : null
}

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

export function OrderWizard({ catalog: cached }: { catalog: Catalog }) {
  // Sent with a refused order. Followed until the page itself has a newer copy.
  const [fresh, setFresh] = useState<Catalog | null>(null)
  const served = fresh && fresh.read_at > cached.read_at ? fresh : cached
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
  const wedding = useWatch({ control, name: "wedding" })
  const eventDate = wedding.event_date
  const wilayaCode = useWatch({ control, name: "delivery.wilaya_code" })
  const deliveryType = useWatch({ control, name: "delivery.type" })
  const photoRequest = useWatch({ control, name: "photo_request" })
  const photosOn = catalog.settings.photo_requests_enabled
  // No product to show (catalog hidden or empty): step 1 is the photo request itself.
  const photoOnly = photosOn && catalog.products.length === 0
  const now = useNow()
  // Set when the database refused the total: the catalog is then read again, and followed as it is.
  // Otherwise a phone with a wrong clock would end a promotion early and never agree on a total.
  const [pricesTrusted, setPricesTrusted] = useState(false)
  const cart = withPhotoRequest(
    buildCart(items, catalog.products, pricesTrusted ? 0 : now),
    photoRequest !== null,
    catalog.settings
  )

  const couponCode = useWatch({ control, name: "coupon_code" })
  const phone = useWatch({ control, name: "customer.phone" })
  const coupon = useCoupon({ code: couponCode, items, phone, subtotal: cart.subtotal })

  const [step, setStep] = useState<Step>(1)
  const [ready, setReady] = useState(false) // the saved draft has been restored
  const [restored, setRestored] = useState(false)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [reference, setReference] = useState<File | null>(null)
  const [photos, setPhotos] = useState<File[]>([])
  const [photoErrors, setPhotoErrors] = useState<PhotoRequestErrors>({})
  const [photoSheet, setPhotoSheet] = useState<{ open: boolean; seq: number } | null>(null)
  const [receipt, setReceipt] = useState<File | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [sending, setSending] = useState<Sending>(null)
  const [refreshing, startRefresh] = useTransition()
  // Raised to ask for the delivery fee again; `requoted` follows once it is answered.
  const [requote, setRequote] = useState(0)
  const [requoted, setRequoted] = useState(0)
  const [quoted, setQuoted] = useState<{ key: string; quote: DeliveryQuote } | null>(null)

  const stepRef = useRef<Step>(1)
  const finished = useRef(false) // order sent: stop saving the draft
  const busy = useRef(false)
  // The catalog that did not know some lines, while a newer one is on its way.
  const outdated = useRef<Catalog["products"] | null>(null)
  const honeypot = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const alert = useRef<HTMLDivElement>(null)

  // An empty cart always shows step 1, whatever the history or the draft says.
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
    const landed = landedOnOrder()
    let target = values.photo_request ? 1 : (historyStep() ?? (landed ? (draft?.step ?? 1) : 1))
    const detailsValid =
      customerSchema.safeParse(values.customer).success &&
      deliverySchema.safeParse(values.delivery).success
    if (target === 3 && !detailsValid) target = 2
    if (photoOnly && values.photo_request === null) values.photo_request = { description: "" }
    form.reset(values)
    showStep(target)
    setRestored(landed && draft !== null && (values.items.length > 0 || !!values.photo_request?.description))
    setReady(true)
  })

  // Runs on mount, and again when Next shows this preserved page after the success page.
  useEffect(() => {
    // localStorage is unknown to the server render, so it can only be applied after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    restore()
    const unsubscribe = form.subscribe({
      formState: { values: true },
      callback: ({ values }) => {
        if (!finished.current) saveDraft(values as OrderValues, stepRef.current)
      },
    })
    return () => {
      unsubscribe()
      if (window.location.pathname !== "/order") landing = false
    }
  }, [form])

  const refresh = useCallback(() => startRefresh(() => router.refresh()), [router])

  // Another tab changed the cart, or sent it.
  const followOtherTab = useEffectEvent(() => {
    if (!ready || finished.current || sending !== null) return
    const saved = readDraft()?.values
    const mine = form.getValues()
    if (saved?.idempotency_key !== mine.idempotency_key) {
      if (saved || mine.items.length > 0) restore()
      return
    }
    if (JSON.stringify(saved.items) !== JSON.stringify(mine.items)) {
      form.setValue("items", saved.items)
    }
    if (saved.coupon_code !== mine.coupon_code) form.setValue("coupon_code", saved.coupon_code)
  })
  const idle = sending === null
  useEffect(() => {
    // Catches up with what another tab did while an order was being sent.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (idle) followOtherTab()
    return onOtherTab(() => followOtherTab())
  }, [idle])

  // Lines the catalog on screen does not offer. It may only be older than the store page that
  // added them, so a newer one is asked for first; what is still unknown then leaves the cart.
  const settleLines = useEffectEvent(() => {
    const known = pruneLines(items, catalog.products)
    if (known.length === items.length) {
      outdated.current = null
      return
    }
    if (outdated.current === null && served !== fresh) {
      outdated.current = catalog.products
      refresh()
      return
    }
    if (outdated.current === catalog.products) return
    outdated.current = null
    setItems((lines) => pruneLines(lines, catalog.products))
    toast("بعض منتجات سلتكِ لم تعد متاحة، فحذفناها منها.")
  })
  useEffect(() => {
    if (ready) settleLines()
  }, [catalog.products, items, ready])

  // /order?photo=1 (store pages, announcements) opens the photo request, once: the parameter then
  // leaves the address. Read here and not on the server, so the page stays prerendered.
  const followPhotoLink = useEffectEvent(() => {
    const url = new URL(window.location.href)
    if (!url.searchParams.has("photo")) return
    url.searchParams.delete("photo")
    // No state of ours or Next's: Next then takes the new address into its router.
    window.history.replaceState(null, "", url)
    showStep(1)
    if (photosOn && !photoOnly) openPhotoSheet()
  })
  useEffect(() => {
    if (!ready) return
    // After the effects of this mount, which close any sheet left open.
    const timer = setTimeout(() => followPhotoLink())
    return () => clearTimeout(timer)
  }, [ready])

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
        if (cancelled) return
        if (quote) setQuoted({ key: `${wilayaCode}:${deliveryType}`, quote })
        setRequoted(requote)
      })
    return () => {
      cancelled = true
    }
  }, [shown, wilayaCode, deliveryType, requote])

  const wilaya = catalog.wilayas.find((w) => w.code === wilayaCode)
  const catalogFee = deliveryType ? (wilaya?.[`${deliveryType}_fee`] ?? null) : null
  const fee = quoted?.key === quoteKey ? quoted.quote.fee : catalogFee
  const { discount } = coupon
  const deposit = estimateDeposit(catalog.settings, cart, discount)
  const total = cart.subtotal - discount + (fee ?? 0)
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

  // Every change of the lines goes through the saved draft, which another tab may have changed.
  function setItems(update: (lines: OrderLineValues[]) => OrderLineValues[]) {
    const next = updateDraftLines(form.getValues(), stepRef.current, update)
    form.setValue("items", next, { shouldDirty: true })
  }

  function changeQty(key: string, qty: number) {
    setProblem(null)
    setItems((lines) => lines.map((line) => (lineKey(line) === key ? { ...line, qty } : line)))
  }

  function removeLine(key: string) {
    const before = form.getValues("items")
    const index = before.findIndex((line) => lineKey(line) === key)
    if (index < 0) return
    setProblem(null)
    const removed = before[index]
    setItems((lines) => lines.filter((line) => lineKey(line) !== key))
    toast("حُذف المنتج من سلتكِ.", {
      action: {
        label: "تراجع",
        onClick: () => {
          setItems((now) =>
            now.some((line) => lineKey(line) === key)
              ? now
              : [...now.slice(0, index), removed, ...now.slice(index)]
          )
        },
      },
    })
  }

  function openPhotoSheet() {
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

  // Replaces the line being edited; identical choices share one line.
  function replaceLine(key: string, line: OrderLineValues) {
    setItems((lines) => {
      const at = lines.findIndex((l) => lineKey(l) === key)
      const rest = lines.filter((_, i) => i !== at)
      if (rest.some((l) => lineKey(l) === lineKey(line))) return mergeLine(rest, line) ?? rest
      if (at < 0) return mergeLine(lines, line) ?? lines
      return [...rest.slice(0, at), line, ...rest.slice(at)]
    })
  }

  function openSheet(productId: string, editKey: string) {
    setSheet((previous) => ({ productId, editKey, open: true, seq: (previous?.seq ?? 0) + 1 }))
  }

  const closeSheet = () => setSheet((current) => current && { ...current, open: false })

  function saveSelection({ line, wedding, reference: photo }: ProductSelection) {
    if (sheet) replaceLine(sheet.editKey, line)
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
    clearDraft()
    form.reset(fresh)
    setReference(null)
    setReceipt(null)
    setPhotos([])
    setPhotoErrors({})
    showStep(1)
    toast("بدأنا طلبية جديدة.", {
      action: {
        label: "تراجع",
        onClick: () => {
          const since = readDraft()?.values.items ?? []
          clearDraft()
          form.reset(previous)
          saveDraft(previous, 1)
          setItems((lines) => since.reduce((all, line) => mergeLine(all, line) ?? all, lines))
        },
      },
    })
  }

  function fail(reason: ProblemReason, line?: number, current?: CachedCatalog) {
    if (current?.settings) {
      setFresh({ ...current, settings: current.settings })
      setPricesTrusted(true)
    }
    let next = problemFor(reason, contact !== null)
    if (reason === "ML_OUT_OF_STOCK") {
      const item = line === undefined ? undefined : form.getValues("items")[line]
      next = soldOutProblem(catalog.products.find((p) => p.id === item?.product_id)?.name)
    }
    if (reason === "ML_PRICE_CHANGED") {
      next = { ...next, totals: total }
      setPricesTrusted(true)
      setRequote((n) => n + 1)
      coupon.recheck()
    }
    if (isCouponRefusal(reason)) {
      next = { ...next, totals: total }
      coupon.refuse(reason)
    }
    setSending(null)
    setProblem(next)
    if (next.refresh && !current) refresh()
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
    const key = values.idempotency_key
    // Written before sending: the page may be closed before the answer comes.
    const earlier = readSent(key)
    if (!earlier) writeSent(key, values.items)
    let result: SubmitResult
    try {
      result = await submitOrder({
        ...values,
        // A code that takes nothing off is not sent: the total on screen is without it.
        coupon_code: coupon.result?.ok ? values.coupon_code : "",
        expected_total: fee === null ? null : total,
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
    if (!result.ok) {
      // The database refuses only when no order has this key. Any other refusal came before it, and
      // says nothing of an earlier send. "unavailable" is no answer: the order may exist.
      if (result.reason.startsWith("ML_") || (!earlier && result.reason !== "unavailable")) {
        writeSent(key, null)
      }
      return fail(result.reason, result.line, result.catalog)
    }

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
    // A repeated send returns the first order: lines added since then stay in the cart.
    const sentLines = (result.duplicate && earlier) || values.items
    writeSent(key, null)
    const left = finishDraft(key, sentLines)
    if (result.duplicate && left) {
      toast("وصلتنا طلبيتكِ السابقة من قبل، وهذه تفاصيلها. ما أضفتِه بعدها ما زال في سلتكِ ولم يُطلب بعد.", {
        duration: 15000,
      })
    }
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

  function refuseSoldOut(line: CartLine) {
    setProblem(soldOutProblem(line.product.name))
    refresh() // it may be available again
  }

  async function next() {
    if (busy.current) return
    setProblem(null)
    // Wedding orders need the event date before anything else.
    const soldOut = cart.lines.find((line) => line.stock === "sold_out")
    const undated = !eventDate && cart.lines.find((line) => line.product.is_wedding)
    if (shown === 1) {
      if (!checkPhotoRequest()) return
      if (soldOut) return refuseSoldOut(soldOut)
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
      if (soldOut) {
        goTo(1)
        return refuseSoldOut(soldOut)
      }
      // The check itself failed: she decides, rather than losing the discount without a word.
      const { result } = coupon
      if (result && !result.ok && (result.reason === "unavailable" || result.reason === "rate_limited")) {
        setProblem({ message: "تعذّر التحقق من كود التخفيض. أعيدي المحاولة، أو احذفي الكود للمتابعة دونه." })
        return
      }
      await form.handleSubmit(send, (errors) => {
        if (errors.items || errors.photo_request) {
          goTo(1)
          if (checkPhotoRequest() && errors.items?.message) setProblem({ message: errors.items.message })
        } else {
          setAttempt((n) => n + 1)
          goTo(2)
        }
      })()
    } finally {
      busy.current = false
    }
  }

  const sheetProduct = catalog.products.find((p) => p.id === sheet?.productId)
  const editing = sheet
    ? (items.find((line) => lineKey(line) === sheet.editKey) ?? null)
    : null
  const contact = whatsappUrl(catalog.settings.whatsapp_number)
  // Not restored yet, or waiting for a catalog that knows the lines.
  const cartLoading = !ready || (refreshing && items.length > 0 && cart.lines.length === 0)
  // The total on screen may still change: sending waits.
  const updating = refreshing || coupon.checking || requote !== requoted

  const couponField = (
    <CouponField
      code={couponCode}
      result={coupon.result}
      checking={coupon.checking}
      discount={discount}
      onCheck={coupon.check}
      onKeep={(code) => form.setValue("coupon_code", code, { shouldDirty: true })}
      onRemove={() => form.setValue("coupon_code", "", { shouldDirty: true })}
      onRetry={coupon.recheck}
    />
  )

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

        {photoOnly && shown === 1 ? (
          <BrandHeader shopName={catalog.settings.shop_name} />
        ) : (
          <div className="flex items-center justify-between gap-3">
            {shown === 1 ? (
              <Link href="/shop" className={`${textButton} -ms-2 text-base`}>
                <ArrowLeft aria-hidden className="size-5 rtl:-scale-x-100" />
                متابعة التسوق
              </Link>
            ) : (
              <button type="button" className={`${textButton} -ms-2 text-base`} onClick={goBack}>
                <ArrowLeft aria-hidden className="size-5 rtl:-scale-x-100" />
                رجوع
              </button>
            )}
            <Link
              href="/"
              className={`flex min-h-11 items-center gap-2 rounded-lg px-1 font-semibold ${focusRing}`}
            >
              <LotusMark className="size-9" />
              <bdi>{catalog.settings.shop_name}</bdi>
            </Link>
          </div>
        )}

        <StepProgress step={shown} first={photoOnly ? "الصورة" : undefined} />

        <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">
          {photoOnly && shown === 1 ? "ماذا تودّين أن تطلبي؟" : TITLES[shown - 1]}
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
            {problem.totals !== undefined && (
              <dl className="flex flex-col gap-1 border-t border-destructive/20 pt-2">
                <div className="flex justify-between gap-3">
                  <dt>المجموع السابق</dt>
                  <dd>
                    <Money amount={problem.totals} />
                  </dd>
                </div>
                <div className="flex justify-between gap-3 font-semibold" aria-live="polite">
                  <dt>المجموع الجديد</dt>
                  <dd>{updating ? "جارٍ التحديث…" : <Money amount={total} />}</dd>
                </div>
              </dl>
            )}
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
        {shown === 1 &&
          !photoOnly &&
          (cartLoading ? (
            <CartSkeleton />
          ) : (
            <>
              {cart.count === 0 && <EmptyCart />}
              {cart.lines.length > 0 && (
                <CartLines
                  cart={cart}
                  wedding={wedding}
                  onQty={changeQty}
                  onRemove={removeLine}
                  onEdit={openSheet}
                />
              )}
              {photosOn && (
                <PhotoRequestCard
                  request={photoRequest}
                  photos={photos}
                  onOpen={openPhotoSheet}
                  onRemove={removePhotoRequest}
                />
              )}
              {cart.lines.length > 0 && (
                <CartTotals cart={cart} code={couponCode} discount={discount}>
                  {couponField}
                </CartTotals>
              )}
            </>
          ))}
        {shown === 1 && <PondStrip />}
        {shown === 2 && <StepInfo form={form} wilayas={catalog.wilayas} attempt={attempt} />}
        {shown === 3 && (
          <>
            {/* Sending can rule a code out (used before with this phone): say why the discount went away. */}
            {couponCode && coupon.result && !coupon.result.ok && couponField}
            <SummaryStep
              control={control}
              cart={cart}
              discount={discount}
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

      <div
        hidden={ready && !photoOnly && cart.count === 0}
        className="fixed inset-x-0 bottom-0 z-30 bg-card pb-[env(safe-area-inset-bottom)] shadow-bar"
      >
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
              {ready && "اختاري منتجاً أو أرسلي صورة."}
            </p>
          ) : photoOnly ? (
            // The request is the whole order and is on the page: no cart to open.
            <p className="flex min-h-12 min-w-24 flex-col justify-center px-2">
              <span className="text-xs text-muted-foreground">{PHOTO_REQUEST_NAME}</span>
              <span className="font-semibold">حسب الطلب</span>
            </p>
          ) : (
            <p className="flex min-h-12 min-w-24 flex-col justify-center px-2">
              <span className="text-xs text-muted-foreground">
                {countPieces(cart.count)}
                {cart.hasPriced && barFee !== null && "، مع التوصيل"}
              </span>
              <span className="font-semibold">
                {cart.hasPriced ? (
                  <Money amount={cart.subtotal - discount + (barFee ?? 0)} />
                ) : (
                  "حسب الطلب"
                )}
              </span>
            </p>
          )}
          <Button
            type="button"
            className={`${primaryButton} ${cart.count === 0 || sending ? "" : "flex-1"} min-w-36`}
            disabled={!ready || cart.count === 0 || sending !== null || (shown === 3 && updating)}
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
          wedding={wedding}
          reference={reference}
          onClose={closeSheet}
          onSave={saveSelection}
        />
      )}
    </>
  )
}
