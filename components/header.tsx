"use client"

import { useState } from "react"
import { adminScope } from "@/lib/admin-scope"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { LogOut, Menu, Home, Calendar, BarChart, FileText, School, Star, Shield, Building2, Users, Settings, Plane,  UserMinus, Loader2, User as UserIcon, ChevronDown } from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"
import { useAuth } from "@/lib/firebase/AuthContext"
import { removeMemberFromOrganization } from "@/lib/firebase/organizations"
import { useToast } from "@/hooks/use-toast"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export default function Header() {
  const router = useRouter()
  const pathname = usePathname()
  const { user, userData, organization, signOut, refreshUserData } = useAuth()
  const { toast } = useToast()
  const [showLeaveDialog, setShowLeaveDialog] = useState(false)
  const [isLeavingOrg, setIsLeavingOrg] = useState(false)

  const isOrgAdmin = userData?.organizationRole === 'admin' || organization?.adminId === user?.uid
  const canAccessOrganizationMenu = !!organization?.id
  const canLeaveOrganization = !!organization?.id && !isOrgAdmin

  const handleLogout = async () => {
    await signOut()
  }

  const handleLeaveOrganization = async () => {
    if (!user?.uid || !organization?.id || !canLeaveOrganization) return

    setIsLeavingOrg(true)
    try {
      const success = await removeMemberFromOrganization(organization.id, user.uid)
      if (!success) {
        toast({
          title: 'Unable to leave organization',
          description: 'Please try again.',
          variant: 'destructive',
        })
        return
      }

      await refreshUserData()
      toast({
        title: 'Left organization',
        description: 'You can now join another organization using an invite code.',
      })
      setShowLeaveDialog(false)
      router.push('/onboarding')
    } catch (error) {
      console.error('Error leaving organization:', error)
      toast({
        title: 'Unable to leave organization',
        description: 'Please try again.',
        variant: 'destructive',
      })
    } finally {
      setIsLeavingOrg(false)
    }
  }

  // Get display name from Firebase user or userData
  const displayName = userData?.displayName || user?.displayName || "Teacher"
  const photoURL = user?.photoURL
  const userInitial = displayName.charAt(0).toUpperCase()

  const sections = [
    { name: "Overview", href: "/dashboard", Icon: Home },
    { name: "Schedule", href: "/schedule", Icon: Calendar },
    { name: "Calendar", href: "/important-dates", Icon: Star },
    { name: "Notes", href: "/notes", Icon: FileText },
    { name: "Leave", href: "/leaves", Icon: Plane },
    { name: "Reports", href: "/statistics", Icon: BarChart },
  ]
  if (adminScope(userData, organization)) sections.push({ name: "Admin", href: "/admin", Icon: Shield })

  return (
    <header className="sticky top-0 z-30 border-b bg-card">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 px-4 sm:px-8">
        <Link className="flex h-16 items-center gap-2 text-lg font-bold tracking-tight" href="/dashboard">
          <span className="rounded-xl bg-indigo-700 p-2 text-white"><School size={20}/></span>TeacherHQ
        </Link>
        <nav aria-label="Workspace" className="order-last flex w-full gap-1 overflow-x-auto pb-2 xl:order-none xl:w-auto xl:pb-0">
          {sections.map(({ name, href, Icon }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
              className="flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted aria-[current=page]:bg-accent aria-[current=page]:text-primary">
              <Icon size={16}/>{name}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" aria-label="Account and organization" className="gap-2 px-1">
                <Avatar className="h-8 w-8"><AvatarImage src={photoURL || undefined}/><AvatarFallback>{userInitial}</AvatarFallback></Avatar>
                <ChevronDown size={15}/>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 p-2">
              <DropdownMenuLabel className="truncate">{displayName}</DropdownMenuLabel>
              <DropdownMenuItem asChild><Link href="/profile"><UserIcon/>My profile</Link></DropdownMenuItem>
              <DropdownMenuSeparator/>
              {canAccessOrganizationMenu ? <>
                <DropdownMenuLabel className="truncate">{organization?.name}</DropdownMenuLabel>
                <DropdownMenuItem asChild><Link href="/org/members"><Users/>Members</Link></DropdownMenuItem>
                {isOrgAdmin && <DropdownMenuItem asChild><Link href="/org/settings"><Settings/>Organization settings</Link></DropdownMenuItem>}
                {canLeaveOrganization && <DropdownMenuItem onSelect={() => setShowLeaveDialog(true)}><UserMinus/>Leave organization</DropdownMenuItem>}
              </> : <DropdownMenuItem asChild><Link href="/onboarding"><Building2/>Join an organization</Link></DropdownMenuItem>}
              <DropdownMenuSeparator/>
              <DropdownMenuItem onSelect={handleLogout}><LogOut/>Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <AlertDialog open={showLeaveDialog} onOpenChange={setShowLeaveDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave Organization?</AlertDialogTitle>
            <AlertDialogDescription>
              You will lose access to your current organization until you join again using an invite code.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLeavingOrg}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleLeaveOrganization}
              disabled={isLeavingOrg}
              className="bg-red-600 hover:bg-red-700"
            >
              {isLeavingOrg ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Leaving...
                </>
              ) : (
                'Leave Organization'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </header>
  )
}

