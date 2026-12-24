// "12" -> 12. Anything else in the address is not a product or category: null.
export function parseCode(value: string): number | null {
  return /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null
}

// generateStaticParams must return something, even while the catalog is empty or hidden.
// "0" is never a code: it prerenders the 404.
export const orNone = (codes: number[]) => (codes.length ? codes : [0]).map((code) => ({ code: String(code) }))
