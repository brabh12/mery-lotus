// Overrides of the shadcn defaults, used by the public forms and the admin alike: 48px controls on
// porcelain, 16px text (no iOS zoom) and a full-strength focus ring (docs/DESIGN.md).
export const focusRing =
  "outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"

export const control = `h-12 bg-card px-3.5 text-base md:text-base ${focusRing}`

export const textArea = `min-h-24 bg-card px-3.5 py-3 text-base md:text-base ${focusRing}`

export const primaryButton = `h-12 px-5 hover:bg-primary-hover active:bg-primary-active ${focusRing}`

export const destructiveButton = `h-12 bg-destructive px-5 text-destructive-foreground hover:bg-destructive/90 active:bg-destructive ${focusRing}`

export const secondaryButton = `h-12 px-5 ${focusRing}`

export const outlineButton = `h-12 border-input bg-card px-5 hover:bg-accent hover:text-accent-foreground ${focusRing}`

export const textButton = `inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-primary outline-none hover:bg-accent hover:text-accent-foreground ${focusRing}`
