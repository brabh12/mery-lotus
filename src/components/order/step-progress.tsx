import { cn } from "@/lib/utils"

export const STEP_NAMES = ["المنتجات", "معلوماتكِ", "الملخّص"] as const
export type Step = 1 | 2 | 3

// `first` renames step 1 (the photo step when the form offers photos only).
export function StepProgress({ step, first }: { step: Step; first?: string }) {
  const names = [first ?? STEP_NAMES[0], STEP_NAMES[1], STEP_NAMES[2]]
  return (
    <nav aria-label="مراحل الطلبية">
      <p className="sr-only" aria-live="polite">
        الخطوة <bdi dir="ltr">{step}</bdi> من <bdi dir="ltr">3</bdi>: {names[step - 1]}
      </p>
      <ol className="grid grid-cols-3 gap-2">
        {names.map((name, index) => {
          const number = index + 1
          return (
            <li
              key={name}
              aria-current={number === step ? "step" : undefined}
              className="flex flex-col gap-1.5"
            >
              <span
                aria-hidden
                className={cn(
                  "h-1 rounded-full transition-colors",
                  number < step ? "bg-rose" : number === step ? "bg-primary" : "bg-border"
                )}
              />
              <span
                className={cn(
                  "text-xs",
                  number === step ? "font-semibold text-foreground" : "text-muted-foreground"
                )}
              >
                <bdi dir="ltr">{number}</bdi>. {name}
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
