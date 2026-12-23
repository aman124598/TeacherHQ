"use client"

import Link from "next/link"
import { QuickJump } from "@/components/quick-jump"
import { ThemeToggle } from "@/components/theme-toggle"
import { adminScope, canOpen } from "@/lib/admin-scope"
import { useAuth } from "@/lib/firebase/AuthContext"
import { useRouter, usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import AdminSidebar from "@/components/admin-sidebar"
import AdminLogin from "@/components/admin-login"
import { setAdminAuthenticated, isAdminAuthenticated, clearAdminAuth } from "@/lib/admin-auth"
import { Menu, LogOut } from "lucide-react"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, userData, organization, loading } = useAuth()
  const scope = adminScope(userData, organization)
  const identity = JSON.stringify([user?.uid, scope])
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  useEffect(() => setOpen(false), [pathname])
  const router = useRouter()
  const [authenticated, setAuthenticated] = useState<string | null>(null)
  useEffect(() => {
    if (loading) return
    if (!user) {
      clearAdminAuth()
      router.replace("/")
      return
    }
    setAuthenticated(isAdminAuthenticated(identity) ? identity : "")
  }, [user, loading, router, identity])

  const handleAdminLoginSuccess = () => {
    setAdminAuthenticated(identity)
    setAuthenticated(identity)
  }

  const handleAdminLogout = () => {
    clearAdminAuth()
    setAuthenticated("")
    router.push("/dashboard")
  }

  // Loading state for initial Firebase auth check
  if (authenticated === null || loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    )
  }

  // Not logged in to Firebase
  if (!user) return null

  // Show admin login if not authenticated as admin
  if (user.uid !== userData?.uid || !scope || !canOpen(scope, pathname)) {
    return <main className="mx-auto max-w-lg px-5 py-24 text-center">
      <h1 className="text-2xl font-semibold">This page requires additional access</h1>
      <p className="my-4 text-muted-foreground">Check your organization and assigned role with your administrator.</p>
      <Button asChild><Link href={scope ? "/admin" : "/dashboard"}>Return to overview</Link></Button>
    </main>
  }
  if (authenticated !== identity) {
    return <AdminLogin onSuccess={handleAdminLoginSuccess} />
  }

  return (
    <div className="flex h-dvh bg-background overflow-hidden">
      {/* Desktop Sidebar */}
      <AdminSidebar scope={scope} />

      <div className="min-w-0 flex-1 flex flex-col overflow-hidden">
        {/* Mobile Header */}
        <header className="md:hidden h-16 bg-white dark:bg-slate-800 border-b dark:border-slate-700 flex items-center px-4 justify-between shrink-0">
          <Link href="/admin" className="font-semibold tracking-tight">TeacherHQ Admin</Link>
          <div className="flex items-center gap-2">
            <QuickJump scope={scope}/><ThemeToggle/>
            <Button
              variant="ghost"
              aria-label="Exit admin" size="icon"
              onClick={handleAdminLogout}
              className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
            >
              <LogOut className="h-5 w-5" />
            </Button>
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button aria-label="Open navigation" variant="ghost" size="icon">
                  <Menu className="h-6 w-6" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 border-0 bg-[#211f50] p-0 text-white">
                <SheetTitle className="sr-only">Administration</SheetTitle>
                <AdminSidebar mobile scope={scope} />
              </SheetContent>
            </Sheet>
          </div>
        </header>

        {/* Desktop Header with logout */}
        <header className="hidden md:flex h-14 bg-white dark:bg-slate-800 border-b dark:border-slate-700 items-center px-6 justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">{organization?.name} / {scope.kind === "organization" ? "Administration" : scope.kind === "branch" ? "Branch overview" : "Department overview"}</span>
          </div>
          <div className="flex items-center gap-3"><QuickJump scope={scope}/><ThemeToggle/>
          <Button
            variant="outline"
            size="sm"
            onClick={handleAdminLogout}
            className="text-red-500 border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-red-900 dark:hover:bg-red-900/20"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Exit Admin
          </Button></div>
        </header>

        {/* Main Content Area */}
        <main key={identity} className="admin-workspace flex-1 overflow-y-auto p-4 md:p-7 xl:p-10">
          <div className="max-w-7xl mx-auto animate-fade-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
