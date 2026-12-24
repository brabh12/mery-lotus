import {
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  ClipboardPlus,
  Ellipsis,
  House,
  Megaphone,
  Package,
  Percent,
  ReceiptText,
  Settings,
  Star,
  Tag,
  Tags,
  TicketPercent,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react"

export type NavItem = { href: string; label: string; icon: LucideIcon }

// Bottom tab bar order; the add button sits in the middle.
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/admin", label: "الرئيسية", icon: House },
  { href: "/admin/orders", label: "الطلبيات", icon: ClipboardList },
  { href: "/admin/finance", label: "المالية", icon: Wallet },
  { href: "/admin/more", label: "المزيد", icon: Ellipsis },
]

export const REVIEWS_PATH = "/admin/reviews"

// Sections reached through "المزيد".
export const MORE_ITEMS: readonly NavItem[] = [
  { href: "/admin/products", label: "المنتجات", icon: Package },
  { href: "/admin/products/categories", label: "فئات المنتجات", icon: Tags },
  { href: "/admin/offers", label: "العروض", icon: Tag },
  { href: REVIEWS_PATH, label: "التقييمات", icon: Star },
  { href: "/admin/expenses", label: "المصاريف", icon: ReceiptText },
  { href: "/admin/workshops", label: "الورشات", icon: CalendarDays },
  { href: "/admin/customers", label: "الزبونات", icon: Users },
  { href: "/admin/settings", label: "الإعدادات", icon: Settings },
]

export const ADD_ACTIONS: readonly (NavItem & { hint: string })[] = [
  {
    href: "/admin/orders/new",
    label: "طلبية جديدة",
    hint: "من رسالة أو مكالمة أو معرض",
    icon: ClipboardPlus,
  },
  {
    href: "/admin/expenses/new",
    label: "مصروف جديد",
    hint: "مواد أولية أو تغليف أو غيرها",
    icon: ReceiptText,
  },
  {
    href: "/admin/offers/new/announcement",
    label: "إعلان جديد",
    hint: "شريط في أعلى المتجر",
    icon: Megaphone,
  },
  {
    href: "/admin/offers/new/discount",
    label: "تخفيض جديد",
    hint: "على منتجات أو على فئة كاملة",
    icon: Percent,
  },
  {
    href: "/admin/offers/new/coupon",
    label: "كود تخفيض",
    hint: "تكتبه الزبونة عند الطلب",
    icon: TicketPercent,
  },
  {
    href: "/admin/workshops/new",
    label: "ورشة جديدة",
    hint: "موعد ومقاعد وسعر المقعد",
    icon: CalendarPlus,
  },
]

function isWithin(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

// pathname is null while the static shell renders, before the address is known.
export function isActiveNavItem(href: string, pathname: string | null): boolean {
  if (pathname === null) return false
  if (href === "/admin") return pathname === href
  if (href === "/admin/more") {
    return [href, ...MORE_ITEMS.map((item) => item.href)].some((path) => isWithin(pathname, path))
  }
  return isWithin(pathname, href)
}
