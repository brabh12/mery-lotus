let pressed = false

if (typeof window !== "undefined") {
  const track = (event: Event) => {
    pressed = event.type === "pointerdown"
  }
  for (const type of ["pointerdown", "pointerup", "pointercancel"]) {
    window.addEventListener(type, track, { capture: true, passive: true })
  }
}

// Runs what a field does on blur once the tap that took the focus away is over. Validating
// earlier shows or hides a message between press and release: the page moves under the finger
// and the button she tapped never receives the click.
export function afterTap(run: () => void) {
  if (!pressed) {
    setTimeout(run)
    return
  }
  const end = () => {
    window.removeEventListener("pointerup", end)
    window.removeEventListener("pointercancel", end)
    setTimeout(run) // the click comes right after pointerup
  }
  window.addEventListener("pointerup", end)
  window.addEventListener("pointercancel", end)
}
