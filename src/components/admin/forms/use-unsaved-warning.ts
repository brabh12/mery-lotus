"use client"

import { useEffect } from "react"

// Asks before a reload or tab close would drop typed changes. Moving between admin pages keeps
// them: Next keeps visited pages alive.
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])
}
