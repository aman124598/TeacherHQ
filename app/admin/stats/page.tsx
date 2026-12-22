"use client"

import { useSearchParams } from "next/navigation"
import { useEffect, useState, Suspense } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { BarChart4, Users, Calendar, TrendingUp, ArrowLeft, RefreshCw, Loader2, Building2, Layers } from "lucide-react"
import Link from "next/link"
import { adminScope, inScope } from "@/lib/admin-scope"
import { Input } from "@/components/ui/input"
import { getAttendanceStats, getUserById, adminRecords } from "@/lib/firebase/firestore"
import { UserData } from "@/lib/firebase/auth"
import { useAuth } from "@/lib/firebase/AuthContext"

function StatsContent() {
  const userId = useSearchParams().get("userId")
  return <Report key={userId} userId={userId}/>
}

function Report({ userId }: { userId: string | null }) {
  const { userData, organization, currentBranch, currentDepartment } = useAuth()
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<UserData | null>(null)
  const [stats, setStats] = useState<any>(null)
  const [globalStats, setGlobalStats] = useState<any>(null)

  const [members, setMembers] = useState<UserData[]>([])
  const [filter, setFilter] = useState("")
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    async function loadData() {
      const scope = adminScope(userData, organization)
      if (!scope) throw new Error("Missing scope")
      if (userId) {
        const member = await getUserById(userId)
        if (!inScope(scope, member)) throw new Error("Member unavailable")
        const summary = await getAttendanceStats(userId, scope.organizationId)
        if (!summary) throw new Error("Report unavailable")
        if (!active) return
        setUser(member)
        setStats(summary)
      } else {
        const { users, records } = await adminRecords(scope)
        if (!active) return
        const totalPresent = records.reduce((total, row) => total + row.present, 0)
        const totalAbsent = records.reduce((total, row) => total + row.absent, 0)
        const total = totalPresent + totalAbsent
        setMembers(users)
        setGlobalStats({ totalUsers: users.length, totalPresent, totalAbsent,
          attendanceRate: total ? Math.round(100 * totalPresent / total) : 0 })
      }
    }
    setLoading(true)
    setFailed(false)
    loadData().catch(() => { if (active) setFailed(true) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [organization, userData, userId])

  if (failed) return <Card className="space-y-4 p-6"><p role="alert">Report unavailable. Check your access or try again.</p>
    <Button asChild variant="outline"><Link href="/admin/stats">All reports</Link></Button>
    <Button onClick={() => window.location.reload()}>Retry</Button></Card>

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
      </div>
    )
  }

  // Global Statistics View
  if (!userId) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Attendance reports
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-muted-foreground italic">Overview for </p>
            {userData?.organizationRole === 'branch_admin' ? (
              <div className="flex items-center gap-1 text-xs font-bold text-gray-700 bg-gray-100 px-2 py-0.5 rounded">
                <Building2 className="w-3 h-3" /> {currentBranch?.name || "Your Branch"}
              </div>
            ) : userData?.organizationRole === 'hod' ? (
              <div className="flex items-center gap-1 text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                <Layers className="w-3 h-3" /> {currentDepartment?.name || "Your Department"}
              </div>
            ) : (
              <span className="text-xs font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">Institution Wide</span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Card className="bg-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-indigo-600">
                  <Users className="h-6 w-6 text-white" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Users</p>
                  <p className="text-3xl font-bold dark:text-white">{globalStats?.totalUsers || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-teal-700">
                  <TrendingUp className="h-6 w-6 text-white" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Present</p>
                  <p className="text-3xl font-bold text-green-600">{globalStats?.totalPresent || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-rose-600">
                  <BarChart4 className="h-6 w-6 text-white" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Absent</p>
                  <p className="text-3xl font-bold text-red-600">{globalStats?.totalAbsent || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-violet-600">
                  <Calendar className="h-6 w-6 text-white" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Attendance Rate</p>
                  <p className="text-3xl font-bold dark:text-white">{globalStats?.attendanceRate || 0}%</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="bg-card">
          <CardHeader>
            <CardTitle>Individual reports</CardTitle>
            <CardDescription>Find a team member by name, email or teacher ID.</CardDescription>
          </CardHeader>
          <CardContent>
            <Input type="search" aria-label="Find a team member" placeholder="Search team" value={filter} onChange={e => setFilter(e.target.value)}/>
            <div className="mt-3 max-h-96 divide-y overflow-y-auto">
              {members.filter(member => [member.displayName, member.email, member.teacherId].join(" ").toLowerCase().includes(filter.trim().toLowerCase())).map(member =>
                <Link key={member.uid} className="flex flex-wrap justify-between gap-2 rounded-xl p-3 hover:bg-muted" href={"/admin/stats?userId=" + encodeURIComponent(member.uid)}>
                  <span className="font-medium">{member.displayName || member.email}</span><span className="text-sm text-muted-foreground">{member.email}</span>
                </Link>)}
              <p className="hidden p-5 text-center text-muted-foreground only:block">No matching team members.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Individual User Statistics View
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" asChild>
          <Link href="/admin/stats" aria-label="Back to reports">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            User Statistics
          </h1>
          <p className="text-muted-foreground mt-1">
            Stats for {user?.displayName || "Unknown User"} ({user?.email || ""})
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-card">
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-teal-700 flex items-center justify-center">
                <TrendingUp className="h-8 w-8 text-white" />
              </div>
              <p className="text-sm text-muted-foreground">Days Present</p>
              <p className="text-4xl font-bold text-green-600 mt-2">{stats?.present || 0}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-rose-600 flex items-center justify-center">
                <BarChart4 className="h-8 w-8 text-white" />
              </div>
              <p className="text-sm text-muted-foreground">Days Absent</p>
              <p className="text-4xl font-bold text-red-600 mt-2">{stats?.absent || 0}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-violet-600 flex items-center justify-center">
                <Calendar className="h-8 w-8 text-white" />
              </div>
              <p className="text-sm text-muted-foreground">Total Days</p>
              <p className="text-4xl font-bold dark:text-white mt-2">{stats?.total || 0}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Attendance History */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle>Attendance History</CardTitle>
          <CardDescription>Recent attendance records for this user</CardDescription>
        </CardHeader>
        <CardContent>
          {stats?.history && stats.history.length > 0 ? (
            <div className="space-y-2">
              {stats.history.map((record: any, index: number) => (
                <div key={index} className="flex items-center justify-between p-3 rounded-lg border dark:border-slate-700">
                  <span className="dark:text-white">{record.date}</span>
                  <span className={`font-medium ${record.status === 'present' ? 'text-green-600' : 'text-red-600'}`}>
                    {record.status === 'present' ? 'Present' : 'Absent'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-8">
              No attendance history available yet.
            </p>
          )}
        </CardContent>
      </Card>

      {/* User Info Card */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle>User Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Name</p>
              <p className="font-medium dark:text-white">{user?.displayName || "-"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Email</p>
              <p className="font-medium dark:text-white">{user?.email || "-"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Teacher ID</p>
              <p className="font-medium dark:text-white">{user?.teacherId || "-"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Department</p>
              <p className="font-medium dark:text-white">{user?.department || "-"}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function AdminStatsPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
      </div>
    }>
      <StatsContent />
    </Suspense>
  )
}
