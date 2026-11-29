import type { Metadata, Viewport } from "next"

// Head tags of the installable admin. Only /login and /admin use them, so customers on /order
// are never offered the admin app. The manifest is public/admin.webmanifest.
export const adminPwaMetadata: Metadata = {
  manifest: "/admin.webmanifest",
  applicationName: "Mery's LotuS",
  appleWebApp: { capable: true, title: "Mery's LotuS", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
  robots: { index: false, follow: false },
}

export const adminViewport: Viewport = {
  themeColor: "#FAF6EF",
  viewportFit: "cover", // makes env(safe-area-inset-*) real on phones with a home indicator
}
