// Settings and seed rows still waiting for the owner contain "TODO_CLIENT". Customers must
// never read a placeholder: callers show their own fallback when this returns null.
export function clientText(value: string | null | undefined): string | null {
  const text = value?.trim()
  return text && !text.includes("TODO_CLIENT") ? text : null
}
