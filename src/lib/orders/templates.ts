// WhatsApp message templates (editable in settings). Variables: {name} {ref} {total} {balance} {date}
// The one list of variables: the settings editor and the order screen both read it.

export const TEMPLATE_VARIABLES = {
  name: "اسم الزبونة",
  ref: "رقم الطلبية",
  total: "المجموع",
  balance: "المبلغ المتبقي",
  date: "موعد الجاهزية",
} as const

export type TemplateVariable = keyof typeof TEMPLATE_VARIABLES
export type TemplateValues = Record<TemplateVariable, string>

const PATTERN = new RegExp(`\\{(${Object.keys(TEMPLATE_VARIABLES).join("|")})\\}`, "g")

// The variables a template uses, once each, in order of appearance.
export function templateVariables(body: string): TemplateVariable[] {
  return [...new Set([...body.matchAll(PATTERN)].map((match) => match[1] as TemplateVariable))]
}

// An empty value leaves the {variable} in place, so a gap is visible before sending.
export function fillTemplate(body: string, values: TemplateValues): string {
  return body.replace(PATTERN, (found, key: TemplateVariable) => values[key].trim() || found)
}
