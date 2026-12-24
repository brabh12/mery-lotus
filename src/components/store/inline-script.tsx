// A script the browser runs while it parses the page, before the first paint. On client
// navigations React would not run it and warns about it, hence the inert type there.
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
