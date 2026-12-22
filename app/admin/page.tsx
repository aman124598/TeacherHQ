"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowUpRight, CalendarDays, ClipboardCheck, ListChecks, RefreshCw, Users, CalendarClock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useAuth } from "@/lib/firebase/AuthContext"
import { adminScope } from "@/lib/admin-scope"
import { adminRoster, adminQueue } from "@/lib/firebase/firestore"
import type { UserData } from "@/lib/firebase/auth"

type Overview = Awaited<ReturnType<typeof adminQueue>> & { users: UserData[] }

export default function AdminDashboard() {
  const { userData, organization, currentBranch, currentDepartment } = useAuth()
  const [data, setData] = useState<Overview | null>(null)
  const [revision, setRevision] = useState(0)
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const scope = adminScope(userData, organization)
  const full = scope?.kind === "organization"

  useEffect(() => {
    const access = adminScope(userData, organization)
    if (!access) return
    let active = true
    setLoading(true)
    setFailed(false)
    Promise.all([
      adminRoster(access),
      access.kind === "organization" ? adminQueue(access.organizationId) : { tasks: [], leaves: [] }
    ]).then(([users, queue]) => {
      if (active) setData({ users, ...queue })
    }).catch(() => {
      if (active) setFailed(true)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [revision, organization, userData])

  const names = new Map(data?.users.map(u => [u.uid, u.displayName || u.email]))
  const campus = full ? organization?.name : scope?.kind === "branch" ? currentBranch?.name : currentDepartment?.name
  const cards = [
    { label: "Team members", value: data?.users.length, href: full ? "/admin/users" : "/admin/schedule", Icon: Users, tone: "bg-indigo-100 text-indigo-800" },
    ...(full ? [
      { label: "Open tasks", value: data?.tasks.length, href: "/admin/tasks", Icon: ListChecks, tone: "bg-amber-100 text-amber-900" },
      { label: "Leave requests", value: data?.leaves.length, href: "/admin/leaves", Icon: CalendarClock, tone: "bg-teal-100 text-teal-900" },
    ] : []),
  ]

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="mb-2 text-sm font-medium text-muted-foreground">{campus || organization?.name}</p>
        <h1 className="text-3xl font-semibold tracking-tight">Campus overview</h1>
      </div>
      <Button variant="outline" disabled={loading} onClick={() => setRevision(value => value + 1)}>
        <RefreshCw className={loading ? "animate-spin" : ""}/>Refresh
      </Button>
    </div>
    {failed && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-900">Refresh failed. {data ? "Showing the last loaded data." : "Check access and try again."}</p>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Link href="/admin/attendance" className="flex min-h-36 flex-col justify-between gap-5 rounded-3xl bg-[#302b79] p-5 text-white hover:bg-indigo-800">
        <ClipboardCheck size={26}/><span className="flex items-center justify-between font-medium">Attendance records <ArrowUpRight size={18}/></span>
      </Link>
      {cards.map(({ label, value, href, Icon, tone }) => <Link key={label} href={href} className="rounded-3xl border bg-card p-5 transition hover:border-indigo-400">
        <div className="flex items-center justify-between"><span className={"rounded-xl p-2 " + tone}><Icon size={20}/></span><ArrowUpRight size={18} className="text-muted-foreground"/></div>
        <div className="mt-3 text-3xl font-semibold tabular-nums">{value ?? "-"}</div><div className="text-sm text-muted-foreground">{label}</div>
      </Link>)}
    </div>
    {loading && !data && <p role="status">Loading campus data...</p>}
    {data && full && <div className="grid gap-5 lg:grid-cols-2">
      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Upcoming work</h2><Link href="/admin/tasks" className="text-sm font-medium text-primary">Manage tasks</Link></div>
        {!data.tasks.length && <p className="text-muted-foreground">No open tasks or notices.</p>}
        {data.tasks.slice(0, 5).map(task => <div key={task.id} className="flex items-center justify-between gap-4 border-t py-4">
          <div className="min-w-0"><p className="break-words font-medium">{task.title}</p><p className="truncate text-sm text-muted-foreground">{task.assignedTo === "all" ? "All teachers" : names.get(task.assignedTo) || "Former member"}</p></div>
          <span className="shrink-0 text-sm text-muted-foreground">{task.dueDate?.toDate?.().toLocaleDateString(undefined, { timeZone: "UTC" }) || "No deadline"}</span>
        </div>)}
      </Card>
      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Awaiting approval</h2><Link href="/admin/leaves" className="text-sm font-medium text-primary">Review leave</Link></div>
        {!data.leaves.length && <p className="text-muted-foreground">No leave requests to review.</p>}
        {data.leaves.slice(0, 5).map(item => <div key={item.id} className="flex items-center gap-4 border-t py-4">
          <CalendarDays className="shrink-0 text-primary"/><div><p className="font-medium">{item.userName || names.get(item.userId)}</p><p className="text-sm text-muted-foreground">{item.startDate} to {item.endDate}</p></div>
        </div>)}
      </Card>
    </div>}
    <Card className="flex flex-wrap items-center gap-3 p-5">
      <h2 className="mr-auto font-semibold">Workspace tools</h2>
      <Button variant="outline" asChild><Link href="/admin/schedule">Edit schedules</Link></Button>
      <Button variant="outline" asChild><Link href="/admin/stats">Attendance reports</Link></Button>
      {full && <Button asChild><Link href="/org/members">Invite members</Link></Button>}
    </Card>
  </div>
}
