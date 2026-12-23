import { LayoutDashboard, Users, CalendarRange, ListChecks, BarChart4, CreditCard, ClipboardCheck, Settings, CalendarCheck2, Building2, Network, CalendarDays, NotebookPen, CalendarClock, ChartNoAxesCombined, Shield } from "lucide-react"

export const adminLinks = [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    { href: "/admin/attendance", label: "Attendance", icon: ClipboardCheck },
    { href: "/admin/branches", label: "Campus Branches", icon: Building2 },
    { href: "/admin/departments", label: "Departments", icon: Network },
    { href: "/admin/users", label: "People", icon: Users },
    { href: "/admin/schedule", label: "Schedule Editor", icon: CalendarRange },
    { href: "/admin/tasks", label: "Tasks & Events", icon: ListChecks },
    { href: "/admin/leaves", label: "Leave Approvals", icon: CalendarCheck2 },
    { href: "/admin/stats", label: "Statistics", icon: BarChart4 },
    { href: "/admin/billing", label: "Billing & Plans", icon: CreditCard },
    { href: "/org/settings", label: "Settings", icon: Settings },
]

export const teacherLinks = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Schedule", href: "/schedule", icon: CalendarRange },
  { label: "Calendar", href: "/important-dates", icon: CalendarDays },
  { label: "Notes", href: "/notes", icon: NotebookPen },
  { label: "Leave", href: "/leaves", icon: CalendarClock },
  { label: "Reports", href: "/statistics", icon: ChartNoAxesCombined },
]
export const adminEntry = { label: "Admin", href: "/admin", icon: Shield }
