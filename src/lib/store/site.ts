// Vercel provides the production domain by itself (see metadataBase in app/layout.tsx).
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL

export const SITE_URL = host ? `https://${host}` : "http://localhost:3000"

export const absoluteUrl = (path: string) => new URL(path, SITE_URL).toString()
