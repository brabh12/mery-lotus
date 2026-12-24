import type { Metadata, Viewport } from "next"
import { IBM_Plex_Sans_Arabic } from "next/font/google"
import "./globals.css"
import { Providers } from "@/components/providers"
import { Toaster } from "@/components/ui/sonner"

const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600"],
  display: "swap",
})

// Link previews need absolute addresses. Vercel provides the production domain by itself.
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL

export const metadata: Metadata = {
  metadataBase: new URL(productionHost ? `https://${productionHost}` : "http://localhost:3000"),
  title: "Mery's LotuS · متجر مريم",
  description: "شموع وهدايا وديكور مصنوعة يدوياً حسب الطلب.",
  // Pages must not set openGraph: it would replace this one, image included.
  openGraph: { type: "website", siteName: "Mery's LotuS", locale: "ar_DZ" },
  twitter: { card: "summary_large_image" },
}

export const viewport: Viewport = {
  themeColor: "#FAF6EF",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" className={`${plexArabic.variable} h-full antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <Providers>
          {children}
          <Toaster />
        </Providers>
      </body>
    </html>
  )
}
