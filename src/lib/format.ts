// Numbers, counts, money and phones. Dates live in ./format-date.ts, which carries date-fns: kept
// apart so the order form's first screen does not download it.

const numberFormatter = new Intl.NumberFormat("ar-DZ", {
  numberingSystem: "latn", // Western digits, always
  maximumFractionDigits: 0,
})

// Money is an integer number of dinars (DZD). Never pass a float here.
export function formatNumber(amount: number): string {
  if (!Number.isSafeInteger(amount)) {
    throw new RangeError(`formatNumber expects a safe integer, got ${amount}`)
  }
  return numberFormatter.format(amount)
}

// Plain-text form, for WhatsApp messages and exports. In the UI use <Money>.
export function formatDZD(amount: number): string {
  return `${formatNumber(amount)} دج`
}

type PluralForms = {
  zero?: string // when left out, 0 reads like 100: "0 قطعة"
  one: string
  two: string
  few: string // 3 to 10, after the number
  many: string // 11 to 99, after the number
  other?: string // 100, 101, 102…, after the number (defaults to `many`)
}

const pluralRules = new Intl.PluralRules("ar")

// The one Arabic plural counter of the app (docs/DESIGN.md).
export function counter(forms: PluralForms) {
  return (n: number): string => {
    const category = pluralRules.select(n)
    if (category === "zero" && forms.zero) return forms.zero
    if (category === "one") return forms.one
    if (category === "two") return forms.two
    const noun = category === "few" ? forms.few : category === "many" ? forms.many : (forms.other ?? forms.many)
    return `${formatNumber(n)} ${noun}`
  }
}

// Phone keyboards set to Arabic type ٠-٩ (and ٫ ٬ as decimal and thousands marks); the app always
// stores and shows 0-9.
export function toWesternDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ".")
    .replace(/٬/g, ",")
}

// Turns +213 / 00213 / 213 prefixes into the local 0XXXXXXXXX form.
// Strips spaces, dashes, dots and brackets. Returns the cleaned input when it cannot be normalized.
export function normalizePhoneDZ(input: string): string {
  const cleaned = toWesternDigits(input)
    // Direction marks come with numbers pasted from WhatsApp or contacts (same list in normalize_phone_dz).
    .replace(/[\s.\-()\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")

  if (cleaned.startsWith("+213")) return "0" + cleaned.slice(4)
  if (cleaned.startsWith("00213")) return "0" + cleaned.slice(5)
  if (/^213[567]\d{8}$/.test(cleaned)) return "0" + cleaned.slice(3)
  return cleaned
}

// Algerian mobile numbers: 05, 06 or 07, then 8 digits.
const ALGERIAN_MOBILE = /^0[567][0-9]{8}$/

export function isValidPhoneDZ(input: string): boolean {
  return ALGERIAN_MOBILE.test(normalizePhoneDZ(input))
}
