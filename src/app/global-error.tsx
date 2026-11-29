"use client"

// Replaces the root layout when it fails, so it brings its own document, styles and font.
import { IBM_Plex_Sans_Arabic } from "next/font/google"

import "./globals.css"
import { PageError } from "@/components/page-error"

const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "600"],
  display: "swap",
})

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="ar" dir="rtl" className={`${plexArabic.variable} h-full antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <title>تعذّر عرض الصفحة · Mery&apos;s LotuS</title>
        <PageError retry={retry} />
      </body>
    </html>
  )
}
