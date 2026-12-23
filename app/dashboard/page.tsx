"use client"

import { ArrowUpRight, ChevronDown as ExpandAgenda } from "lucide-react"

import { watchAttendance, watchAssignedTasks, type TaskData } from "@/lib/firebase/firestore"
import { attendanceSummary } from "@/lib/firebase/attendance"
import dynamic from "next/dynamic"
import { useState, useEffect } from "react"
import Link from "next/link"
import Campus from "@/components/campus"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { CheckCircle, MapPin, Calendar, BookOpen, BarChart4, FileText } from "lucide-react"
import { calculateDistance } from "@/lib/distance-calculator"
import { useAuth } from "@/lib/firebase/AuthContext"

const TodoList = dynamic(() => import("@/components/todo-list"), {
  ssr: false,
})

const WelcomeTour = dynamic(() => import("@/components/welcome-tour"), {
  ssr: false,
})

const tools = [
  { title: "Schedule", href: "/schedule", Icon: Calendar },
  { title: "My notes", href: "/notes", Icon: BookOpen },
  { title: "Leave requests", href: "/leaves", Icon: FileText },
  { title: "Statistics", href: "/statistics", Icon: BarChart4 },
]

// Key for storing tour completion in localStorage
const TOUR_COMPLETED_KEY = "tourCompleted"

export default function Dashboard() {
  const [expanded, setExpanded] = useState(false)
  const [sample, setSample] = useState(1)
  const { user, userData, organization, currentBranch, loading } = useAuth()
  const [isLocationVerified, setIsLocationVerified] = useState(false)
  const [currentLocation, setCurrentLocation] = useState<{ scope: string, latitude: number, longitude: number, distance: number, expires: number } | null>(null)
  const [isWithinRange, setIsWithinRange] = useState(false)
  const [isMarkingAttendance, setIsMarkingAttendance] = useState(false)
  const [attendanceStatus, setAttendanceStatus] = useState<string | null>(null)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [isVerifyingLocation, setIsVerifyingLocation] = useState(false)
  const [isMounted, setIsMounted] = useState(false)
  const [events, setEvents] = useState<any[]>([])
  const [assigned, setAssigned] = useState<TaskData[]>([])
  const [taskError, setTaskError] = useState(false)
  const collegeLocation = currentBranch?.location ?? organization?.location ?? { latitude: 13.072204074042398, longitude: 77.50754474895987 }
  const [showTour, setShowTour] = useState(false)



  const [summary, setSummary] = useState<ReturnType<typeof attendanceSummary> | null>(null)
  const [statsError, setStatsError] = useState(false)
  const [today, setToday] = useState(() => new Date().toISOString().slice(0, 10))
  const attendanceStats = summary ?? attendanceSummary()
  const record = attendanceStats.history.find(entry => entry.date === today)
  const done = Boolean(record) || attendanceStatus === "success"
  const radius = currentBranch?.locationRadius || organization?.locationRadius || 700
  const enabled = organization?.settings?.attendanceEnabled !== false
  const needsLocation = organization?.settings?.locationVerification !== false
  const ready = enabled && (!needsLocation || (isWithinRange && isLocationVerified && currentLocation?.scope === scopeKey()))
  function scopeKey() {
    return [user?.uid, today, collegeLocation.latitude, collegeLocation.longitude, radius].join(":")
  }
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.parse(today) - (6 - i) * 86400000).toISOString().slice(0, 10)
    return { date, status: attendanceStats.history.find(entry => entry.date === date)?.status || "No record" }
  })

  useEffect(() => {
    if (!currentLocation) return
    const timer = setTimeout(() => {
      setIsLocationVerified(false)
      setCurrentLocation(null)
      setLocationError("Location expired. Verify again before checking in.")
    }, 120000)
    return () => clearTimeout(timer)
  }, [currentLocation])

  useEffect(() => {
    setSummary(null)
    setStatsError(false)
    setAttendanceStatus(null)
    if (!user?.uid) return
    return watchAttendance(user.uid, setSummary, () => setStatsError(true))
  }, [user?.uid])

  useEffect(() => {
    const timer = setInterval(() => {
      const date = new Date().toISOString().slice(0, 10)
      if (date !== today) {
        setToday(date)
        setAttendanceStatus(null)
      }
    }, 10000)
    return () => clearInterval(timer)
  }, [today])

  // Get display name from Firebase user
  const displayName = userData?.displayName || user?.displayName || "Teacher"

  useEffect(() => {
    setIsMounted(true)
  }, [])

  useEffect(() => {
    let active = true
    setEvents([])
    setAssigned([])
    setTaskError(false)
    if (!user?.uid || !userData?.organizationId) return
    const uid = user.uid
    import("@/lib/firebase/firestore").then(async ({ getUserEvents }) => {
      const rows = await getUserEvents(uid)
      if (active) setEvents(rows.map(row => ({
        ...row, date: row.date?.toDate?.() ?? new Date(row.date),
      })))
    })
    const stop = watchAssignedTasks(uid, userData.organizationId, setAssigned, () => setTaskError(true))
    return () => { active = false; stop() }
  }, [user?.uid, userData?.organizationId])

  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const upcomingEvents = [
    ...events.filter(event => event.date >= start),
    ...assigned.map(task => {
      const due = task.dueDate?.toDate?.() ?? (task.dueDate ? new Date(task.dueDate) : null)
      const date = due ? new Date(due.toISOString().slice(0, 10) + "T00:00:00") : start
      return { ...task, date, undated: !due, overdue: date < start }
    })
  ].sort((a, b) => a.date.getTime() - b.date.getTime())


  useEffect(() => {
    if (!user?.uid) return

    const userTourKey = `${TOUR_COMPLETED_KEY}_${user.uid}`
    const tourCompleted = localStorage.getItem(userTourKey)
    setShowTour(!tourCompleted)
  }, [user?.uid])

  // Return greeting based on local time
  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return "Good morning"
    if (hour < 17) return "Good afternoon"
    return "Good evening"
  }

  const getLocation = async () => {
    setLocationError(null)
    setCurrentLocation(null)
    setIsLocationVerified(false)
    setSample(1)
    setIsVerifyingLocation(true)
    setAttendanceStatus(null)

    try {
      const { Geolocation } = await import("@capacitor/geolocation")

      const { Capacitor } = await import("@capacitor/core")
      if (Capacitor.isNativePlatform()) {
        let permissions = await Geolocation.checkPermissions()
        if (permissions.location !== "granted") permissions = await Geolocation.requestPermissions()
        if (permissions.location !== "granted") {
          setLocationError("Allow location access in device settings and retry.")
          return
        }
      }

      // Anti-Spoofing: Collect 3 samples with 800ms intervals
      const samples: any[] = [];
      for (let i = 0; i < 3; i++) {
        setSample(i + 1)
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        });
        samples.push(pos.coords);
        if (i < 2) await new Promise(r => setTimeout(r, 800));
      }

      const first = samples[0];

      // 1. Check for "GPS Jitter"
      // Real GPS naturally fluctuates by tiny amounts. Fake GPS is usually mathematically static.
      const isStatic = samples.every(s => s.latitude === first.latitude && s.longitude === first.longitude);

      // 2. Check for missing real-world metrics (altitude, speed, heading)
      // Fake GPS apps often fail to generate these realistically.
      const isMissingMetrics = first.altitude === null && first.speed === null && first.heading === null;

      // If coordinates are perfectly static across multiple readings AND lack hardware metrics, it's highly likely spoofed.
      // However, Laptops/Desktops use WiFi/IP routing which is naturally static. We only enforce this on Mobile.
      const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

      if (isMobile && isStatic && isMissingMetrics) {
        setLocationError("Mock location detected. Please disable any Fake GPS apps and use real GPS.");
        setIsVerifyingLocation(false);
        return;
      }

      const userLat = first.latitude
      const userLng = first.longitude

      const { distanceInMeters, isWithinRange } = calculateDistance(
        userLat,
        userLng,
        collegeLocation.latitude,
        collegeLocation.longitude,
        radius,
      )

      setCurrentLocation({
        scope: scopeKey(),
        expires: Date.now() + 120000,
        latitude: userLat,
        longitude: userLng,
        distance: distanceInMeters,
      })

      setIsWithinRange(isWithinRange)
      setIsLocationVerified(true)
    } catch (error: any) {
      setLocationError(error.code === 1 ? "Allow location in your browser settings and retry." : error.message || "Failed to retrieve location")
    } finally {
      setIsVerifyingLocation(false)
    }
  }

  const handleAttendanceSubmit = async () => {
    if (needsLocation && currentLocation && Date.now() >= currentLocation.expires) {
      setCurrentLocation(null)
      setLocationError("Location expired. Verify again before checking in.")
      return
    }
    if (!ready || done || isMarkingAttendance) {
      setAttendanceStatus("location-error")
      return
    }

    if (!user?.uid) {
      setAttendanceStatus("error")
      return
    }

    setIsMarkingAttendance(true)
    setAttendanceStatus(null)

    try {
      const { markAttendance } = await import("@/lib/firebase/firestore")

      const result = await markAttendance(
        user.uid,
        userData?.organizationId || null,
        userData?.branchId || null,
        userData?.departmentId || null,
        needsLocation && currentLocation ? {
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          distance: currentLocation.distance,
        } : null
      )

      if (result.success || result.alreadyMarked) {
        setAttendanceStatus("success")
      } else {
        setAttendanceStatus("error")
      }
    } catch (error) {
      console.error("Error marking attendance", error)
      setAttendanceStatus("error")
    } finally {
      setIsMarkingAttendance(false)
    }
  }

  // Handle tour completion
  const handleTourComplete = () => {
    if (user?.uid) {
      const userTourKey = `${TOUR_COMPLETED_KEY}_${user.uid}`
      localStorage.setItem(userTourKey, 'true')
    }
    setShowTour(false)
  }

  // Handle tour skip
  const handleTourSkip = () => {
    if (user?.uid) {
      const userTourKey = `${TOUR_COMPLETED_KEY}_${user.uid}`
      localStorage.setItem(userTourKey, 'true')
    }
    setShowTour(false)
  }

  // Get badge color based on event type
  const getBadgeColor = (type: string) => {
    switch (type) {
      case "exam":
        return "bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800"
      case "meeting":
        return "bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800"
      case "holiday":
        return "bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-300 border-green-200 dark:border-green-800"
      case "other":
        return "bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-800"
      default:
        return "bg-gray-100 dark:bg-gray-900 text-gray-800 dark:text-gray-300 border-gray-200 dark:border-gray-800"
    }
  }

  if (!isMounted) return null

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin h-10 w-10 border-4 border-purple-600 border-t-transparent rounded-full"></div>
          <p className="text-muted-foreground">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Welcome Tour for new users */}
      {showTour && (
        <WelcomeTour
          userName={displayName}
          onComplete={handleTourComplete}
          onSkip={handleTourSkip}
        />
      )}

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-8 sm:py-10">
        <header>
          <p className="mb-2 text-sm font-medium text-muted-foreground">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
          <h1 className="break-words text-3xl font-semibold tracking-tight sm:text-4xl">{getGreeting()}, {displayName}</h1>
        </header>
        <div className="grid gap-5 lg:grid-cols-[1.7fr_1fr]">
          <section className="relative isolate overflow-hidden rounded-3xl bg-[#292664] p-6 text-white sm:p-8">
            <Campus className="absolute bottom-0 right-0 -z-10 hidden w-[44%] sm:block" />
            <div className="space-y-4 sm:w-[58%]">
              <div className="flex items-center gap-2 text-sm text-indigo-100"><MapPin size={17}/>{currentBranch?.name || organization?.name || "Campus attendance"}</div>
              <div aria-live="polite">
                <h2 className="text-2xl font-semibold tracking-tight">{done ? "Checked in" : ready ? "Ready to check in" : "Daily check-in"}</h2>
                <p className="mt-2 text-sm leading-6 text-indigo-100">
                  {done ? record?.timeIn ? "Attendance saved at " + record.timeIn : "Attendance saved for today."
                    : !enabled ? "Your organization has paused attendance." : locationError || (attendanceStatus === "error" ? "Could not save attendance. Check your connection and retry."
                    : !needsLocation ? "Your organization allows check-in without location verification." : isVerifyingLocation ? "Checking GPS sample " + sample + " of 3…"
                    : currentLocation ? Math.round(currentLocation.distance) + " m from campus · " + (ready ? "Within range" : "Outside the " + radius + " m radius")
                    : "Verify your location within " + radius + " m of campus to mark attendance.")}
                </p>
              </div>
              {done ? <Link className="inline-flex items-center gap-2 font-medium" href="/statistics"><CheckCircle size={18}/> View attendance history</Link> :
                <div className="flex flex-wrap items-center gap-3">
                  <Button className="h-12 rounded-xl bg-white px-6 font-semibold text-indigo-950 hover:bg-indigo-50"
                    disabled={!enabled || isVerifyingLocation || isMarkingAttendance}
                    onClick={ready ? handleAttendanceSubmit : getLocation}>
                    {!enabled ? "Check-in paused" : isMarkingAttendance ? "Saving…" : isVerifyingLocation ? "Locating…" : ready ? "Mark attendance" : locationError || currentLocation ? "Retry location" : "Verify location"}
                  </Button>
                  {ready && needsLocation && !isMarkingAttendance && <button className="text-sm underline" onClick={getLocation}>Recheck</button>}
                </div>}
            </div>
          </section>
          <Card className="rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Attendance</h2>
              <Link href="/statistics" className="text-sm font-medium text-indigo-600 dark:text-indigo-300">Full report →</Link>
            </div>
            {statsError ? <p role="alert">Unable to load records. Reload to retry.</p> : !summary ? <p>Loading…</p> :
              <>
                <div className="my-5 flex items-center gap-5">
                  <div className="grid h-24 w-24 shrink-0 place-items-center rounded-full bg-muted" style={{backgroundImage: `conic-gradient(#6455da ${summary.percentage}%, transparent 0)`}}>
                    <span className="grid h-20 w-20 place-items-center rounded-full bg-card text-xl font-bold">{summary.total ? summary.percentage + "%" : "—"}</span>
                  </div>
                  <div className="text-sm leading-7"><p><b>{summary.present}</b> present</p><p><b>{summary.absent}</b> absent</p><p className="text-muted-foreground">{summary.total} recorded days</p></div>
                </div>
                <p className="text-xs text-muted-foreground">Last 7 days · UTC</p>
                <div className="mt-2 grid grid-cols-7 gap-1">
                  {week.map(({ date, status }) => <span key={date} title={date + " · " + status} aria-label={date + " " + status}
                    className={"rounded-lg py-2 text-center text-xs font-semibold " + (status === "present" ? "bg-emerald-100 text-emerald-900" : status === "absent" ? "bg-rose-100 text-rose-900" : "bg-muted text-muted-foreground")}>
                    {date.slice(-2)}</span>)}
                </div>
              </>}
          </Card>
        </div>
        <nav aria-label="Teacher tools" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tools.map(({title, href, Icon}) => <Link key={href} href={href} className="tool-link group flex items-center gap-2 rounded-2xl border bg-card p-3 md:p-4 text-sm font-semibold transition hover:border-indigo-400 hover:shadow-sm">
            <span><Icon size={20}/></span>{title}<ArrowUpRight size={16} className="ml-auto hidden shrink-0 text-muted-foreground group-hover:text-primary lg:block"/>
          </Link>)}
        </nav>
        <div className="grid items-start gap-5 md:grid-cols-2">
          <Card className="min-w-0 rounded-3xl p-6">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Agenda &amp; notices</h2><Link className="text-sm text-indigo-600 dark:text-indigo-300" href="/important-dates">Calendar →</Link></div>
            {taskError && <p role="alert">Assignments unavailable. Reload to retry.</p>}
            {!taskError && !upcomingEvents.length && <p className="py-6 text-sm text-muted-foreground">No upcoming events or deadlines.</p>}
            {upcomingEvents.slice(0, expanded ? undefined : 3).map((event, i) =>
              <details key={event.id + i} className="border-t py-3">
                <summary className="flex cursor-pointer items-center gap-3">
                  <span className="w-14 shrink-0 rounded-xl bg-muted py-2 text-center text-xs font-medium">{event.undated ? "Open" : event.date.toLocaleDateString(undefined,{month:"short",day:"numeric"})}</span>
                  <span className="min-w-0 flex-1 break-words text-sm font-medium">{event.overdue && <span className="mr-2 text-red-600">Overdue</span>}{event.title}</span>
                  <span className={"rounded-md px-2 py-1 text-xs " + getBadgeColor(event.type)}>{event.type || "Event"}</span>
                  <ExpandAgenda size={18} className="shrink-0 text-muted-foreground"/>
                </summary>
                <p className="mt-3 whitespace-pre-line break-words text-sm text-muted-foreground">{event.description || (event.undated ? "No deadline" : event.date.toLocaleDateString(undefined,{dateStyle:"full"}))}</p>
              </details>)}
            {upcomingEvents.length > 3 && <Button variant="outline" className="mt-3 w-full" onClick={() => setExpanded(!expanded)}>{expanded ? "Show fewer" : "Show all " + upcomingEvents.length}</Button>}
          </Card>
          <Card className="min-w-0 rounded-3xl p-6"><h2 className="mb-4 text-lg font-semibold">My tasks</h2><TodoList key={user?.uid} /></Card>
        </div>
      </div>
    </>
  )
}
