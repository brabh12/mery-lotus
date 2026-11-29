// Seed rows still waiting for the owner contain "TODO_CLIENT". The admin sees the rest of the
// text and a "needs editing" mark, never the English token. (Customers: see lib/client-text.ts.)
export function needsEditing(...values: (string | null | undefined)[]): boolean {
  return values.some((value) => value?.includes("TODO_CLIENT"))
}

export function shownName(name: string, fallback = "بلا اسم"): string {
  return name.replace(/TODO_CLIENT:?/g, "").trim() || fallback
}
