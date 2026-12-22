"use client"

import { type AdminScope, canOpen } from "@/lib/admin-scope"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { LayoutDashboard, Users, Calendar, CheckSquare, BarChart4, School, CreditCard, ClipboardCheck, Settings, ArrowLeft, Clock, Building2, MapPin } from "lucide-react"

export default function AdminSidebar({ mobile = false, scope }: { mobile?: boolean; scope: AdminScope }) {
  const pathname = usePathname()

  const links = [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    { href: "/admin/attendance", label: "Attendance", icon: ClipboardCheck },
    { href: "/admin/branches", label: "Campus Branches", icon: Building2 },
    { href: "/admin/departments", label: "Departments", icon: MapPin },
    { href: "/admin/users", label: "People", icon: Users },
    { href: "/admin/schedule", label: "Schedule Editor", icon: Calendar },
    { href: "/admin/tasks", label: "Tasks & Events", icon: CheckSquare },
    { href: "/admin/leaves", label: "Leave Approvals", icon: Clock },
    { href: "/admin/stats", label: "Statistics", icon: BarChart4 },
    { href: "/admin/billing", label: "Billing & Plans", icon: CreditCard },
    { href: "/org/settings", label: "Settings", icon: Settings },
  ].filter(link => canOpen(scope, link.href))

  return (
    <aside className={(mobile ? "flex" : "hidden md:flex") + " h-full w-64 shrink-0 flex-col overflow-y-auto bg-[#191a3d] text-white"}>
      <div className="p-4">
        <Link href="/admin" className="mb-8 mt-2 flex items-center gap-3 px-3 text-lg font-semibold"><School/> TeacherHQ</Link>
        <p className="mb-3 px-3 text-xs font-medium uppercase tracking-widest text-indigo-200">Administration</p>
        <nav aria-label="Administration" className="space-y-1">
          {links.map((link) => {
            const Icon = link.icon
            const isActive = pathname === link.href || link.href !== "/admin" && pathname.startsWith(`${link.href}/`)

            return (
              <Link
                key={link.href}
                aria-current={isActive ? "page" : undefined}
                href={link.href}
                className={`flex items-center text-sm px-3 py-3 rounded-xl transition-all duration-200 group ${isActive
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-indigo-100 hover:bg-white/10"
                  }`}
              >
                <Icon className={`w-5 h-5 mr-3 ${isActive ? "text-white" : "text-indigo-200"}`} />
                <span className="font-medium">{link.label}</span>
              </Link>
            )
          })}
        </nav>
      </div>

      <div className="mt-auto p-6 border-t border-white/10">
        <Link
          href="/dashboard"
          className="flex items-center px-4 py-3 rounded-xl text-indigo-100 hover:bg-white/10 transition-colors"
        >
          <ArrowLeft className="w-5 h-5 mr-3" />
          <span className="font-medium">Back to App</span>
        </Link>
      </div>
    </aside>
  )
}
