import { normalizePhoneDZ } from "@/lib/format"

// wa.me expects the international form without "+". Returns null for a missing or unusable
// number (for example the unfilled TODO_CLIENT setting), so callers can hide the button.
export function whatsappUrl(number: string | null | undefined, text?: string): string | null {
  const local = normalizePhoneDZ(number ?? "")
  if (!/^0\d{8,9}$/.test(local)) return null
  const query = text ? `?text=${encodeURIComponent(text)}` : ""
  return `https://wa.me/213${local.slice(1)}${query}`
}
