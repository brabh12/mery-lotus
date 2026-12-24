import type { MetadataRoute } from "next"

import { absoluteUrl } from "@/lib/store/site"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // /review, /order and /login answer noindex instead: a blocked crawler never reads that.
      disallow: ["/admin", "/api/"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  }
}
