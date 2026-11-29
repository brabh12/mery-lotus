import { Suspense, type ReactNode } from "react"

import { BottomTabBar, BottomTabBarView } from "@/components/admin/bottom-tab-bar"
import { ServiceWorkerRegistration } from "@/components/admin/service-worker-registration"
import { Sidebar, SidebarView } from "@/components/admin/sidebar"

// Static frame: navigation paints immediately, page content streams in behind the guard.
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <a
        href="#admin-content"
        className="sr-only rounded-lg bg-card focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:px-4 focus:py-3"
      >
        الانتقال إلى المحتوى
      </a>
      <Suspense fallback={<SidebarView pathname={null} />}>
        <Sidebar />
      </Suspense>
      <main
        id="admin-content"
        tabIndex={-1}
        className="min-w-0 flex-1 px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(var(--tabbar-height)+env(safe-area-inset-bottom)+1.5rem)] md:px-6 lg:pt-8 lg:pb-12"
      >
        <div className="mx-auto w-full max-w-[70rem]">{children}</div>
      </main>
      <Suspense fallback={<BottomTabBarView pathname={null} />}>
        <BottomTabBar />
      </Suspense>
      <ServiceWorkerRegistration />
    </div>
  )
}
