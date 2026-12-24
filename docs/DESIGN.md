---
name: "Mery's LotuS"
description: "Arabic RTL order form and phone-first admin for a handmade candle, scent and concrete-decor shop"
colors:
  ivory: "#FAF6EF"
  porcelain: "#FFFDF9"
  linen: "#F2EBE0"
  charcoal: "#2E2A28"
  charcoal-soft: "#6B605A"
  rose-deep: "#96485A"
  rose-deep-hover: "#833B4C"
  rose-deep-active: "#70303F"
  rose: "#C98B8F"
  rose-soft: "#F6E3E3"
  rose-ink: "#6F2F3E"
  sage-soft: "#DEE6D5"
  sage: "#9DAE8E"
  sage-ink: "#34472C"
  border: "#E4D9CA"
  border-control: "#8F8172"
  brick: "#A82A14"
  success: "#2C6642"
  warning: "#80520A"
  info: "#245A80"
typography:
  display:
    fontFamily: "IBM Plex Sans Arabic, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.35
  headline:
    fontFamily: "IBM Plex Sans Arabic, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.4
  title:
    fontFamily: "IBM Plex Sans Arabic, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.6
  body:
    fontFamily: "IBM Plex Sans Arabic, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.7
  label:
    fontFamily: "IBM Plex Sans Arabic, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.65
rounded:
  sm: "8px"
  md: "10px"
  lg: "12px"
  xl: "16px"
  sheet: "20px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  3xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.rose-deep}"
    textColor: "{colors.porcelain}"
    rounded: "{rounded.lg}"
    height: "48px"
    padding: "0 20px"
  button-primary-hover:
    backgroundColor: "{colors.rose-deep-hover}"
  button-primary-active:
    backgroundColor: "{colors.rose-deep-active}"
  button-secondary:
    backgroundColor: "{colors.sage-soft}"
    textColor: "{colors.sage-ink}"
    rounded: "{rounded.lg}"
    height: "48px"
  input:
    backgroundColor: "{colors.porcelain}"
    textColor: "{colors.charcoal}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 14px"
  option-chip:
    backgroundColor: "{colors.porcelain}"
    textColor: "{colors.charcoal}"
    rounded: "{rounded.full}"
    height: "44px"
  option-chip-selected:
    backgroundColor: "{colors.rose-soft}"
    textColor: "{colors.rose-ink}"
  card:
    backgroundColor: "{colors.porcelain}"
    textColor: "{colors.charcoal}"
    rounded: "{rounded.xl}"
    padding: "16px"
---

# Design System: Mery's LotuS

Written before any app code, from `docs/BRIEF.md` and `CLAUDE.md`, and re-checked against the built
UI in task 11. Product facts live in [PRODUCT.md](PRODUCT.md). The [Theme CSS](#theme-css) block is
the source for color values (`src/app/globals.css` carries them); the frontmatter mirrors it.

## Overview

**Creative North Star: "The Wrapping Table"**

The table where a finished candle gets wrapped: ivory paper, a dusty rose ribbon, a sprig of sage,
a hand-written ledger beside it. The interface is that surface. It is calm and light, products are the
only loud thing on it, and money reads like a tidy page of accounts.

Both main surfaces are task tools. A customer on a phone, inside Instagram, wants to choose and send.
Mery, between pours, wants to know what is due and mark it done. Familiar controls come first; the
brand shows in color, spacing, the lotus line and the way Arabic copy speaks. Light theme only: both
users are on phones in lit homes and workshops, and product colors must look true.

**Key Characteristics:**

- Ivory page, near-white surfaces, one linen layer for navigation and grouping.
- Dusty rose marks actions and current selection. Sage supports. Charcoal carries text.
- Flat surfaces separated by tone and hairlines; shadow only for things that float.
- Large Arabic type with open line height; 48px controls on the public form.
- Order status always shown as icon + Arabic label + color.

## Colors

A warm, restrained palette: tinted neutrals, one action color, one soft companion.

### Primary

- **Deep Dusty Rose** (`rose-deep`): primary buttons, links, selected state, focus ring, active tab.
  It is darker than a typical dusty rose so white text passes AA.
- **Petal** (`rose`): decoration only (lotus line, progress track accents, illustration). Never text,
  never the only boundary of a control.
- **Blush** (`rose-soft` with `rose-ink` text): selected chips, active nav pill, hover fills.

### Secondary

- **Soft Sage** (`sage-soft` with `sage-ink`): secondary buttons, deposit and delivery information
  panels, quiet positive context.
- **Leaf** (`sage`): decoration only.

### Neutral

- **Ivory** (`ivory`): page background.
- **Porcelain** (`porcelain`): cards, inputs, sheets, popovers.
- **Linen** (`linen`): sidebar, grouped sections, skeletons, table header.
- **Charcoal** (`charcoal`) and **Soft Charcoal** (`charcoal-soft`): text and secondary text.
- **Thread** (`border`): decorative hairlines. **Control Line** (`border-control`): input, checkbox and
  outline-button edges (3:1).

### Semantic

- **Brick** (`brick`): destructive actions, errors, overdue. Redder than the rose so the two never read
  as the same thing, and always paired with an icon and words.
- `success`, `warning`, `info`: feedback and flags, each with a soft background in the theme CSS.

### Named Rules

**The Ribbon Rule.** Rose is the ribbon, not the wrapping paper: actions and selection only, about a
tenth of any screen.

**The one exception.** The store's announcement is a real cut ribbon: a full `primary` band with a
dashed `--ribbon-thread` stitch (decoration only) and a notched end. One at a time, never animated.
Layouts of the store pages: `docs/tasks/16-storefront.md`, section 7.

**The Two Reds Rule.** Never use rose to mean danger, and never use brick as brand color.

## Typography

**Font:** IBM Plex Sans Arabic via `next/font/google`, weights 400, 500, 600, subsets `arabic` and
`latin`, `display: 'swap'`, variable `--font-plex-arabic`. One family for everything.

### Hierarchy

| Role | Tailwind | Size / line height | Weight | Use |
|---|---|---|---|---|
| Store title | `text-4xl` | 36px / 1.3 | 600 | Home and product h1, from `lg` |
| Display | `text-3xl` | 28px / 1.35 | 600 | Net profit figure, success-page title |
| Headline | `text-2xl` | 24px / 1.4 | 600 | Page title |
| Section | `text-xl` | 20px / 1.5 | 600 | Section headings, order total |
| Title | `text-lg` | 17px / 1.6 | 600 | Card and sheet titles |
| Body | `text-base` | 16px / 1.7 | 400 | Text, inputs, buttons (500) |
| Label | `text-sm` | 14px / 1.65 | 500 | Field labels, secondary lines |
| Caption | `text-xs` | 13px / 1.6 | 400–500 | Chips, tab labels, timestamps |

13px is the floor. Inputs stay at 16px or more so iOS does not zoom.

### Named Rules

**The Joined Letters Rule.** No letter-spacing, uppercase transforms, italics, or `break-all` on Arabic.
Hierarchy comes from size and weight.

**The Steady Figures Rule.** Amounts, quantities and dates in lists use `tabular-nums`. Digits aligned
in a Chrome preview with the Google Fonts files; task 01 re-checks with the `next/font` build.

### Numbers, money, phones, dates

- `Intl.NumberFormat('ar-DZ', { numberingSystem: 'latn' })` groups with a period: `1.234.567`.
- Isolate the **number only**, so دج stays after it in Arabic reading order:

```tsx
<span className="whitespace-nowrap tabular-nums"><bdi dir="ltr">{formatNumber(value)}</bdi> دج</span>
```

  Putting `دج` inside the `dir="ltr"` element renders it on the wrong side. `formatDZD()` may return a
  plain string for WhatsApp text; screens use a `<Money>` component built as above.
- Phones, order references (`ML-2026-0042`), tracking numbers and percentages: `<bdi dir="ltr">`.
- Phone inputs: `type="tel"`, `inputMode="tel"`, `dir="ltr"`, `text-end`.
- Amount inputs: `inputMode="numeric"`, whole dinars, `دج` as a fixed suffix outside the input.
- Negative amounts (refunds, loss) use the formatter's minus sign plus a word label, not color alone.
- Counts need Arabic plural forms (`Intl.PluralRules('ar')`): طلبية، طلبيتان، طلبيات.

## Layout

- **Base unit** 4px (Tailwind default). Related items 8–12px, card padding 16px, sections 24–32px, more
  space above a heading than below it.
- **Gutter** 16px at 360px, 24px from `md`.
- **Public form:** one centered column, `max-w-lg` (512px) at every width.
- **Admin:** below `lg`, one column with a bottom tab bar. From `lg` (1024px), a 240px sidebar on the
  start (right) side, content up to 1120px, tables in place of order cards.
- **Fixed bars** respect `env(safe-area-inset-bottom)`; scrolling content reserves their height, and
  `scroll-padding-bottom` keeps focused fields visible. Use `min-h-dvh`, never `h-screen`.
- **Stacking:** sticky bars 30, overlays and sheets 50, toasts 60.
- **Direction:** logical utilities only (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`).

### Screen structure

- **Public header:** the lotus beside the shop name, so products start high on a 360px phone.
- **Order, step 1:** the cart: lines with quantity and edit, coupon code, totals. Products are chosen in
  the store; options and wedding details are edited in a bottom sheet.
- **Order, step 2:** one column of labelled fields; wilaya and commune open full-height searchable
  sheets on phones.
- **Order, step 3:** lines, delivery, total, then a sage deposit panel with payment details (between
  hairlines, each account number with a copy button) and receipt upload, then the estimated ready
  date.
- **Success page:** reference tag, deposit panel, WhatsApp button, then the summary.
- **Sticky CTA bar:** running total at the start, one primary button filling the rest. The total
  includes delivery from step 2 and says "مع التوصيل".
- **Admin home, in this order:** due this week, new orders to confirm, today's workshops, month
  ledger. From `lg` the first two form the wider column, and each waiting order has its three actions
  in one row.
- **Admin order:** customer name as the title, reference and status under it, flags, then one card
  with the items, ready date, balance and next step. A quote's next step is "تسعير الطلبية".
- **Admin lists:** search box first; extra filters behind one control (a sheet on orders, a
  disclosure on expenses). Search and filters are hidden while a list has never had a record.
- **Finance:** period picker, ledger summary, then charts.

## Elevation & Depth

Flat at rest. Depth comes from the ivory / porcelain / linen steps and 1px hairlines. Shadows are warm
brown, soft and offset, and only mark things that float.

- **Raised** (`shadow-raised`): the center add button, a dragged item.
- **Bar** (`shadow-bar`): sticky CTA bar and bottom tab bar, casting upward.
- **Overlay** (`shadow-overlay`): sheets, dialogs, popovers.

**The Flat Paper Rule.** A card has a hairline or a shadow, never both, and cards never nest.

### Motion

150ms for press and hover, 200ms for state changes, 250ms for sheets; ease `--ease-out`. With reduced
motion, spinners keep turning slowly so a busy state stays visible. No page-load
choreography, no scroll reveals, no animation library on `/order`. One authored moment: on the success
page the lotus line draws itself once (CSS `stroke-dashoffset`, about 900ms); with reduced motion it
appears already drawn.

## Shapes

Gently rounded, like a poured candle's edge: 10px inputs, 12px buttons, 16px cards and photos, 20px top
corners on bottom sheets, full pills for chips and status. Base `--radius` is 12px. Borders are 1px;
selected state is a 2px `rose-deep` outline.

**The logo.** Her lotus and swan, redrawn as vectors from her card (`scripts/brand/logo.json`). The full
logo (`public/brand/logo.svg`: mark, handwriting, "Meryem store") opens the public pages and the admin
sidebar. The mark alone (`LotusMark`, `text-brand` #FB3769) is for small places: later order steps, login,
empty states, success page, icons. Never redraw, recolor in the header, stretch or mirror it. `brand`
is the logo's color only, never text or a control; `primary` stays the action color.

**The backdrop** (owner's request, task 15; replaces the earlier "never a repeating background" rule).
Customer pages, login and 404 sit on her card's marble, with lotus sprays in the top corners and, from
`lg`, a pond with candles and gifts in each margin (`Backdrop`). Section headings end in a lotus sprig;
the product list ends in `PondStrip` below `lg`. Everything is `aria-hidden`, behind the content, and
built by `scripts/brand/build.mjs`. Only the candle flames move, and not with reduced motion. Marble
stays light enough for AA text. No scenery inside cards, sheets, forms or the admin.

**Imagery.** Product photos are hers and carry the brand. Missing photo: her marble with the logo mark
in `rose`. No stock or generated photos presented as her products.

## Components

All start from shadcn/ui, restyled with these tokens. Every interactive component has default, hover,
focus-visible, active, disabled, loading and error states.

### Buttons

- **Shape:** 12px radius; 48px high on public pages, 44px minimum in admin. shadcn's default heights are
  smaller and must be raised in the variants.
- **Primary:** `bg-primary text-primary-foreground`, `hover:bg-primary-hover`,
  `active:bg-primary-active`. One per screen.
- **Secondary:** sage soft. **Outline:** porcelain with `border-input`. **Ghost:** text only, blush on
  hover.
- **Destructive:** brick, with icon and verb, separated from the primary action, always confirmed.
- **Loading:** keeps its width, shows a spinner plus the action in progress, and is disabled.
- **WhatsApp:** secondary style with icon and "واتساب"; do not import WhatsApp's bright green.

### Inputs and fields

Visible label above, helper text below, 48px, porcelain, `border-input`, 16px text at every width.
Focus: 2px `ring` with 2px offset at full opacity. Never put `outline-none` beside
`focus-visible:outline-*` (Tailwind v4 then draws nothing). Error: brick border, icon and message
under the field, linked with `aria-describedby`; after
a failed submit, focus a summary that links to each invalid field. Mark optional fields "(اختياري)"
and leave required ones unmarked, since most are required.

### Chips

Chips are 44px pills with a `border-input` edge (`chipClass` in `components/chip.ts`); selected adds
blush fill, 2px rose outline and a check icon. Price delta reads inside the chip. Choice rows wrap;
navigation rows (order categories, order status tabs below `lg`) scroll sideways. Chips never shrink
text.

### Cards

Porcelain, 16px radius, hairline, 16px padding. Whole card tappable when it leads somewhere, with
separate 44px quick actions. A list inside a card is divided rows, never more cards. No colored side
stripes.

### Navigation

- **Bottom tab bar:** 64px plus safe area, porcelain, five items (الرئيسية، الطلبيات، إضافة، المالية،
  المزيد), icon above 13px label. Active: rose-ink icon and label on a blush pill. Center add: 56px rose
  circle with accessible name "إضافة", opening a bottom sheet.
- **Sidebar (`lg`+):** linen, same destinations, add button at the top.
- **Sheets:** bottom on phones. On desktop, `side="right"` is the start edge in this RTL app.

### Icons

`lucide-react`, 20px (14px in chips), stroke 1.75. No emoji. Mirror directional icons (arrows,
chevrons, `Truck`, `Undo2`, send) with `rtl:-scale-x-100`; do not mirror checks, clocks, phones or logos.

### Product components

| Component | Notes |
|---|---|
| `Money`, `LotusMark`, `PageHeader`, `EmptyState`, `ErrorState`, `PageError` | Display and page states |
| `chipClass`, `FieldMessage` | The one chip look; the one field error |
| `forms/controls`, `forms/fields`, `forms/choices` | Admin inputs: plain, form-bound, chips and check rows |
| `ConfirmDialog` / `ConfirmButton`, `SubmitButton`, `SaveBar`, `FormSheet` | The one confirmation and save pattern |
| `SearchInput`, `Pagination`, `PaymentLine`, `BookingState` | Shared by admin lists and record pages |
| `BottomTabBar`, `Sidebar`, `AddSheet` | See Navigation |
| `StepProgress` | Three named, numbered steps; "الخطوة 2 من 3" is announced to screen readers |
| `ProductCard`, `ProductSheet`, `QtyStepper`, `SearchPicker`, `FileUpload` | Order form |
| `PaymentInfo`, `ReferenceTag`, `ShopNotice` | Deposit text with copy, gift-tag reference, closed or failed page |
| `StatusChip`, `FlagBadges`, `OrderCards`, `OrderTable` | Orders; see Status |

### Ledger summary (signature component)

The month's money as one porcelain sheet, read top to bottom, not a grid of metric tiles:
المداخيل, minus المصاريف, a hairline, then الربح الصافي in display size with the margin beside it.
المبالغ المتبقية and المبيعات المسلّمة sit below as separate rows. Each row is a 56px tap target opening
its records. Comparison with last month is written out with an arrow icon and words ("أعلى من الشهر
الماضي بـ …"). A loss turns the figure brick and reads "خسارة".

### Order status

| Status | Label | Icon (lucide) | Treatment |
|---|---|---|---|
| `new` | جديدة | `Inbox` | blue tint |
| `awaiting_deposit` | بانتظار العربون | `Hourglass` | amber tint |
| `confirmed` | مؤكدة | `BadgeCheck` | teal tint |
| `in_production` | قيد التحضير | `Flame` | rose tint |
| `ready` | جاهزة | `PackageCheck` | olive tint |
| `shipped` | عند شركة التوصيل | `Truck` | plum tint |
| `delivered` | مُسلّمة | `CircleCheckBig` | solid green (finished) |
| `cancelled` | ملغاة | `CircleX` | grey tint |
| `returned` | مرتجعة | `Undo2` | brick outline (exception) |

Chip: 28px, pill, 13px/500, 14px icon, 1px border, label never truncated or wrapped. A chip that changes
status is a separate 44px button.

```ts
// Full class strings so Tailwind can detect them.
export const ORDER_STATUS = {
  new:              { label: 'جديدة',            icon: 'Inbox',          className: 'bg-status-new text-status-new-foreground border-status-new-border' },
  awaiting_deposit: { label: 'بانتظار العربون',   icon: 'Hourglass',      className: 'bg-status-awaiting text-status-awaiting-foreground border-status-awaiting-border' },
  confirmed:        { label: 'مؤكدة',            icon: 'BadgeCheck',     className: 'bg-status-confirmed text-status-confirmed-foreground border-status-confirmed-border' },
  in_production:    { label: 'قيد التحضير',       icon: 'Flame',          className: 'bg-status-production text-status-production-foreground border-status-production-border' },
  ready:            { label: 'جاهزة',            icon: 'PackageCheck',   className: 'bg-status-ready text-status-ready-foreground border-status-ready-border' },
  shipped:          { label: 'عند شركة التوصيل',  icon: 'Truck',          className: 'bg-status-shipped text-status-shipped-foreground border-status-shipped-border' },
  delivered:        { label: 'مُسلّمة',           icon: 'CircleCheckBig', className: 'bg-status-delivered text-status-delivered-foreground border-status-delivered-border' },
  cancelled:        { label: 'ملغاة',            icon: 'CircleX',        className: 'bg-status-cancelled text-status-cancelled-foreground border-status-cancelled-border' },
  returned:         { label: 'مرتجعة',           icon: 'Undo2',          className: 'bg-status-returned text-status-returned-foreground border-status-returned-border' },
} as const;
```

### Flags and payments

| Flag | Label | Icon | Classes |
|---|---|---|---|
| Wedding | توزيعات العروس | `Gem` | `bg-card text-primary border-primary` |
| Overdue | متأخرة | `AlarmClock` | `bg-destructive text-destructive-foreground`; due date also brick |
| Due within 3 days | موعدها قريب | `CalendarClock` | `bg-warning-soft text-warning-soft-foreground` |
| Quote request | طلب تسعيرة | `MessageSquareQuote` | `bg-info-soft text-info-soft-foreground` |
| Overpaid | دفع زائد | `TriangleAlert` | `bg-warning-soft text-warning-soft-foreground` |
| Blacklisted (admin only) | محظورة | `Ban` | `bg-destructive-soft text-destructive-soft-foreground` |

Payment kinds: `deposit` عربون، `balance` باقي المبلغ، `full` دفع كامل، `refund` استرجاع (with minus
sign). Methods: `cash` نقداً، `ccp` CCP، `baridimob` BaridiMob، `other` أخرى.

### Feedback and states

- **Loading:** linen skeletons in the shape of the content.
- **Empty:** lotus line, one sentence, one action. Example: "لا توجد طلبيات بعد." + "إضافة طلبية".
- **Toasts:** top of screen so they do not cover the bottom bar, polite live region, with a rose
  "تراجع" button where an action can be undone (including order status changes).
- **Offline or failed:** say what happened and offer "إعادة المحاولة"; keep the typed data.

### Charts

shadcn charts on Recharts. Colors only through `ChartConfig` and CSS variables.

| Chart | Form | Color |
|---|---|---|
| Income by source | Donut, one slice per source | `chart-1`…`chart-6`, `chart-other` |
| Expenses by category | Horizontal bars, largest first | all `chart-expense`; one series, no legend |
| Income by payment method | List with amount and percentage | no chart |
| 12-month trend | Lines: income solid, expenses dashed `6 4`, profit dotted `2 4` | `chart-income`, `chart-expense`, `chart-profit` |

- Workshops always use `chart-5`. Product categories take 1, 2, 3, 4, 6 by category sort order across
  the whole catalog, not by rank in the period. Categories beyond five, and any in أخرى, use
  `chart-other`. Reordering categories changes their colors.
- RTL: `<XAxis reversed />` so time runs right to left; `<YAxis orientation="right" />`; legends and
  tooltips are HTML with `dir="rtl"`.
- One value axis. Include zero; profit may be negative, with a visible zero line.
- 2px lines, 8px markers, 4px rounded bar ends, 2px gap between slices, faint horizontal grid only.
- Text uses text tokens, never series colors. Tap shows exact values.
- Every chart has a written list or table of the same figures (required for `chart-2`, which is under
  3:1) and a one-sentence summary for screen readers. Percentages use largest-remainder rounding so
  they total 100.
- Phone height 220–260px; show the last 6 months with a switch to 12. Below 640px every second or
  third month is named, counted back from the newest; wider charts name them all.
- Empty period: a sentence and an action, not an empty axis.

### Voice

Warm, short, polite Modern Standard Arabic, addressing a woman. Buttons name the action with a verbal
noun (متابعة، إرسال الطلبية، حفظ التعديلات), which also avoids gendered imperatives. Brand name stays
Latin inside `<bdi>`.

| Moment | Copy |
|---|---|
| Phone error | أدخلي رقم هاتف محمول صحيحاً يبدأ بـ 05 أو 06 أو 07 ويتكوّن من 10 أرقام. |
| Required field | هذا الحقل مطلوب. |
| Sending | جارٍ إرسال الطلبية… |
| Success | وصلتنا طلبيتكِ، شكراً لكِ. |
| Shop closed | نعتذر منكِ، استقبال الطلبيات متوقف مؤقتاً. |
| Blocked order | تعذّر إرسال الطلبية. يمكنكِ مراسلتنا مباشرة. |
| Destructive confirm | هل تريدين إلغاء هذه الطلبية؟ |
| Connection problem | تحققي من اتصال الإنترنت ثم أعيدي المحاولة. |
| Unpriced quote | بعد التسعير (never "0 دج") |

Say "طلبية" for an order. Dialogs close with "رجوع"; "تراجع" is only for undo. Avoid "يرجى". Name the
admin accounts "حسابات الإدارة".

## Do's and Don'ts

### Do:

- **Do** use semantic tokens in components; add a token before adding a hex value.
- **Do** pair every status and flag with an icon and Arabic text.
- **Do** keep touch targets at 44px or more, with 8px between them.
- **Do** put due and overdue work above statistics.
- **Do** test at 360px with long Arabic names, seven-digit amounts and the keyboard open.
- **Do** theme browser defaults: selection, caret, focus ring, underline offset, `theme-color`.

### Don't:

- **Don't** write white text on `rose` or `sage`, or use them for text.
- **Don't** build grids of identical icon-plus-number tiles.
- **Don't** add gradients, glass blur, glows, eyebrow labels, side stripes or emoji.
- **Don't** letter-space Arabic or shrink text to fit.
- **Don't** use physical-direction classes (`ml-`, `mr-`, `left-`, `right-`). shadcn files may ship with
  them: convert after adding each component.
- **Don't** invent prices, phone numbers, links, photos or testimonials.

## Theme CSS

For `src/app/globals.css` (Tailwind v4 with shadcn/ui). If the scaffold installs a different setup,
keep the variable names and values. No `.dark` block: remove the one shadcn generates and any `dark:`
variants.

```css
@import "tailwindcss";

:root {
  color-scheme: light;

  --background: #FAF6EF;
  --foreground: #2E2A28;
  --card: #FFFDF9;
  --card-foreground: #2E2A28;
  --popover: #FFFDF9;
  --popover-foreground: #2E2A28;

  --primary: #96485A;
  --primary-foreground: #FFFDF9;
  --primary-hover: #833B4C;
  --primary-active: #70303F;
  --secondary: #DEE6D5;
  --secondary-foreground: #34472C;
  --muted: #F2EBE0;
  --muted-foreground: #6B605A;
  --accent: #F6E3E3;
  --accent-foreground: #6F2F3E;
  --rose: #C98B8F;
  --sage: #9DAE8E;

  --destructive: #A82A14;
  --destructive-foreground: #FFFDF9;
  --destructive-soft: #F9E0DA;
  --destructive-soft-foreground: #8C2410;
  --success: #2C6642;
  --success-soft: #DFECDD;
  --success-soft-foreground: #245536;
  --warning: #80520A;
  --warning-soft: #F9EBC6;
  --warning-soft-foreground: #73480A;
  --info: #245A80;
  --info-soft: #DFEBF5;
  --info-soft-foreground: #1D4E75;

  --border: #E4D9CA;
  --input: #8F8172;
  --ring: #96485A;

  --status-new: #DFEBF5;
  --status-new-foreground: #1D4E75;
  --status-new-border: #B4CDE3;
  --status-awaiting: #F9EBC6;
  --status-awaiting-foreground: #73480A;
  --status-awaiting-border: #E6CC85;
  --status-confirmed: #D9EEE9;
  --status-confirmed-foreground: #145A50;
  --status-confirmed-border: #A9D3C9;
  --status-production: #F7E1E5;
  --status-production-foreground: #843348;
  --status-production-border: #E5B7C0;
  --status-ready: #E4ECD2;
  --status-ready-foreground: #3F5618;
  --status-ready-border: #C2D29C;
  --status-shipped: #EAE4F5;
  --status-shipped-foreground: #523A82;
  --status-shipped-border: #CABDE5;
  --status-delivered: #2C6642;
  --status-delivered-foreground: #FFFDF9;
  --status-delivered-border: #2C6642;
  --status-cancelled: #ECE7E2;
  --status-cancelled-foreground: #574F49;
  --status-cancelled-border: #D3CAC1;
  --status-returned: #FFFDF9;
  --status-returned-foreground: #8C2410;
  --status-returned-border: #A82A14;

  --chart-1: #A8485F;
  --chart-2: #C98F22;
  --chart-3: #2F6AA8;
  --chart-4: #4F7A32;
  --chart-5: #5E3F8C;
  --chart-6: #1A9C8A;
  --chart-other: #8F847A;
  --chart-income: #3F6B2A;
  --chart-expense: #C9707F;
  --chart-profit: #31619E;
  --chart-grid: #E4D9CA;

  --sidebar: #F2EBE0;
  --sidebar-foreground: #2E2A28;
  --sidebar-primary: #96485A;
  --sidebar-primary-foreground: #FFFDF9;
  --sidebar-accent: #F6E3E3;
  --sidebar-accent-foreground: #6F2F3E;
  --sidebar-border: #E4D9CA;
  --sidebar-ring: #96485A;

  --radius: 0.75rem;

  --elevation-raised: 0 1px 2px rgb(74 48 32 / 0.08), 0 4px 12px rgb(74 48 32 / 0.08);
  --elevation-bar: 0 -4px 16px rgb(74 48 32 / 0.08);
  --elevation-overlay: 0 4px 8px rgb(74 48 32 / 0.08), 0 16px 40px rgb(74 48 32 / 0.16);

  --duration-fast: 150ms;
  --duration-base: 200ms;
  --duration-slow: 250ms;

  --tabbar-height: 4rem;
}

@theme inline {
  --font-sans: var(--font-plex-arabic), system-ui, sans-serif;

  --text-xs: 0.8125rem;
  --text-xs--line-height: 1.6;
  --text-sm: 0.875rem;
  --text-sm--line-height: 1.65;
  --text-base: 1rem;
  --text-base--line-height: 1.7;
  --text-lg: 1.0625rem;
  --text-lg--line-height: 1.6;
  --text-xl: 1.25rem;
  --text-xl--line-height: 1.5;
  --text-2xl: 1.5rem;
  --text-2xl--line-height: 1.4;
  --text-3xl: 1.75rem;
  --text-3xl--line-height: 1.35;

  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
  --radius-2xl: calc(var(--radius) + 8px);

  --shadow-raised: var(--elevation-raised);
  --shadow-bar: var(--elevation-bar);
  --shadow-overlay: var(--elevation-overlay);

  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);

  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-primary-hover: var(--primary-hover);
  --color-primary-active: var(--primary-active);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-rose: var(--rose);
  --color-sage: var(--sage);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-destructive-soft: var(--destructive-soft);
  --color-destructive-soft-foreground: var(--destructive-soft-foreground);
  --color-success: var(--success);
  --color-success-soft: var(--success-soft);
  --color-success-soft-foreground: var(--success-soft-foreground);
  --color-warning: var(--warning);
  --color-warning-soft: var(--warning-soft);
  --color-warning-soft-foreground: var(--warning-soft-foreground);
  --color-info: var(--info);
  --color-info-soft: var(--info-soft);
  --color-info-soft-foreground: var(--info-soft-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);

  --color-status-new: var(--status-new);
  --color-status-new-foreground: var(--status-new-foreground);
  --color-status-new-border: var(--status-new-border);
  --color-status-awaiting: var(--status-awaiting);
  --color-status-awaiting-foreground: var(--status-awaiting-foreground);
  --color-status-awaiting-border: var(--status-awaiting-border);
  --color-status-confirmed: var(--status-confirmed);
  --color-status-confirmed-foreground: var(--status-confirmed-foreground);
  --color-status-confirmed-border: var(--status-confirmed-border);
  --color-status-production: var(--status-production);
  --color-status-production-foreground: var(--status-production-foreground);
  --color-status-production-border: var(--status-production-border);
  --color-status-ready: var(--status-ready);
  --color-status-ready-foreground: var(--status-ready-foreground);
  --color-status-ready-border: var(--status-ready-border);
  --color-status-shipped: var(--status-shipped);
  --color-status-shipped-foreground: var(--status-shipped-foreground);
  --color-status-shipped-border: var(--status-shipped-border);
  --color-status-delivered: var(--status-delivered);
  --color-status-delivered-foreground: var(--status-delivered-foreground);
  --color-status-delivered-border: var(--status-delivered-border);
  --color-status-cancelled: var(--status-cancelled);
  --color-status-cancelled-foreground: var(--status-cancelled-foreground);
  --color-status-cancelled-border: var(--status-cancelled-border);
  --color-status-returned: var(--status-returned);
  --color-status-returned-foreground: var(--status-returned-foreground);
  --color-status-returned-border: var(--status-returned-border);

  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --color-chart-6: var(--chart-6);
  --color-chart-other: var(--chart-other);
  --color-chart-income: var(--chart-income);
  --color-chart-expense: var(--chart-expense);
  --color-chart-profit: var(--chart-profit);
  --color-chart-grid: var(--chart-grid);

  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);
}

@layer base {
  * { border-color: var(--border); }
  body {
    background: var(--background);
    color: var(--foreground);
    font-family: var(--font-sans);
    font-size: var(--text-base);
    line-height: var(--text-base--line-height);
    caret-color: var(--primary);
  }
  h1, h2, h3 { text-wrap: balance; }
  a { text-underline-offset: 0.25em; }
  ::selection { background: var(--accent); color: var(--accent-foreground); }
  :focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
  button, a, [role="button"] { touch-action: manipulation; }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
    .animate-spin {
      animation-duration: 2s !important;
      animation-iteration-count: infinite !important;
    }
  }
}
```

PWA manifest and `<meta name="theme-color">`: `theme_color` and `background_color` are both `#FAF6EF`.
shadcn components often replace the outline with their own ring classes; keep a ring that is at least
2px and uses `ring` at full opacity.

## Contrast (WCAG AA)

Computed from the Theme CSS values. Text needs 4.5:1; control edges, focus rings and chart marks need
3:1.

### Text (minimum 4.5:1)

| Foreground | Background | Ratio | Result |
|---|---|---|---|
| `foreground` #2E2A28 | `background`, `card`, `muted` | 13.19 / 13.99 / 12.00 | Pass |
| `muted-foreground` #6B605A | `background`, `card`, `muted` | 5.66 / 6.00 / 5.15 | Pass |
| `primary` #96485A | `background`, `card`, `muted` | 5.78 / 6.13 / 5.26 | Pass |
| `destructive` #A82A14 | `background`, `card`, `muted` | 6.48 / 6.88 / 5.90 | Pass |
| `success` #2C6642 | `background`, `card`, `muted` | 6.32 / 6.70 / 5.75 | Pass |
| `warning` #80520A | `background`, `card`, `muted` | 6.23 / 6.61 / 5.67 | Pass |
| `info` #245A80 | `background`, `card`, `muted` | 6.84 / 7.25 / 6.22 | Pass |
| `primary-foreground` #FFFDF9 | `primary`, `primary-hover`, `primary-active` | 6.13 / 7.67 / 9.47 | Pass |
| `secondary-foreground` #34472C | `secondary` | 7.86 | Pass |
| `muted-foreground` #6B605A | `accent` | 4.94 | Pass |
| `accent-foreground` #6F2F3E | `accent` | 7.91 | Pass |
| `destructive-foreground` #FFFDF9 | `destructive` | 6.88 | Pass |
| `destructive-soft-foreground` #8C2410 | `destructive-soft` | 7.03 | Pass |
| `success-soft-foreground` #245536 | `success-soft` | 7.08 | Pass |
| `warning-soft-foreground` #73480A | `warning-soft` | 6.66 | Pass |
| `info-soft-foreground` #1D4E75 | `info-soft` | 7.23 | Pass |
| `sidebar-foreground` #2E2A28 | `sidebar` | 12.00 | Pass |
| `sidebar-primary-foreground` #FFFDF9 | `sidebar-primary` | 6.13 | Pass |
| `sidebar-accent-foreground` #6F2F3E | `sidebar-accent` | 7.91 | Pass |
| `status-new-foreground` #1D4E75 | `status-new` | 7.23 | Pass |
| `status-awaiting-foreground` #73480A | `status-awaiting` | 6.66 | Pass |
| `status-confirmed-foreground` #145A50 | `status-confirmed` | 6.66 | Pass |
| `status-production-foreground` #843348 | `status-production` | 6.61 | Pass |
| `status-ready-foreground` #3F5618 | `status-ready` | 6.74 | Pass |
| `status-shipped-foreground` #523A82 | `status-shipped` | 7.40 | Pass |
| `status-delivered-foreground` #FFFDF9 | `status-delivered` | 6.70 | Pass |
| `status-cancelled-foreground` #574F49 | `status-cancelled` | 6.53 | Pass |
| `status-returned-foreground` #8C2410 | `status-returned` | 8.70 | Pass |

### Non-text (minimum 3:1)

| Foreground | Background | Ratio | Result |
|---|---|---|---|
| `input` #8F8172 | `background`, `card`, `muted` | 3.51 / 3.72 / 3.19 | Pass |
| `ring` #96485A | `background`, `card`, `muted`, `accent` | 5.78 / 6.13 / 5.26 / 5.05 | Pass |
| `status-returned-border` #A82A14 | `card`, `background` | 6.88 / 6.48 | Pass |
| `chart-1` #A8485F | `card` | 5.50 | Pass |
| `chart-2` #C98F22 | `card` | 2.78 | Below 3:1, list required |
| `chart-3` #2F6AA8 | `card` | 5.52 | Pass |
| `chart-4` #4F7A32 | `card` | 4.97 | Pass |
| `chart-5` #5E3F8C | `card` | 8.06 | Pass |
| `chart-6` #1A9C8A | `card` | 3.35 | Pass |
| `chart-other` #8F847A | `card` | 3.60 | Pass |
| `chart-income` #3F6B2A | `card` | 6.17 | Pass |
| `chart-expense` #C9707F | `card` | 3.38 | Pass |
| `chart-profit` #31619E | `card` | 6.20 | Pass |

Exempt or conditional:

- `rose`, `sage`, `border`, `chart-grid` and status chip borders are decorative: the chip is identified
  by its label and icon. Never use them as the only edge of a control.
- Disabled controls (50% opacity) are exempt from AA; also set `disabled` and explain why when unclear.
- `chart-2` is below 3:1 and therefore needs the visible figures list.

Chart sets checked with the dataviz skill's palette validator on `#FFFDF9`:

- `chart-1`…`chart-6` (adjacent pairs): lightness, chroma, color-vision and normal-vision checks pass;
  contrast warns for `chart-2` only.
- Income / expenses / profit (all pairs): all checks pass.
- Tritan separation is low for some pairs, so line styles and labels stay mandatory.

## Assumptions

None of these were confirmed by the client.

1. Light theme only in this version.
2. Exact color values were chosen here from the brief's four color names. No logo, packaging photo or
   brand file was available; compare with real packaging and adjust.
3. The lotus line is a placeholder motif until her logo arrives. This task defines it but does not draw
   the SVG.
4. `rose-deep` is darker than a typical dusty rose to meet AA; the softer rose is kept for decoration.
5. Customer and admin copy address a woman; button labels use verbal nouns. Sample copy needs her review.
6. Product selection is a 2-column photo grid with a bottom sheet for options.
7. Admin home leads with due work; money appears as a ledger, not metric tiles.
8. "Due soon" means within 3 days.
9. Time runs right to left in charts.
10. Month names follow whatever the date formatter in task 01 produces; see `docs/NOTES.md`.
11. WhatsApp buttons use shop styling rather than WhatsApp brand green.
12. `ui-ux-pro-max` was used for accessibility, forms, chip, status and chart guidance. Its generated
    palettes, fonts and landing patterns (black and gold, red and pink; Cormorant, Calistoga) conflict
    with the brief and were discarded.
