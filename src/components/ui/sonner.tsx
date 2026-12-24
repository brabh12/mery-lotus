"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

// Light theme only (DESIGN.md: no dark mode in this version).
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      containerAriaLabel="الإشعارات"
      position="top-center"
      className="toaster group"
      offset={{ top: "var(--toast-top, 24px)" }}
      mobileOffset={{ top: "var(--toast-top, 16px)" }}
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          fontFamily: "var(--font-sans)", // Sonner defaults to the system font
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
          // The undo button needs a full touch target.
          actionButton: "min-h-11! rounded-lg! bg-primary! px-4! text-sm! font-medium! text-primary-foreground!",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
