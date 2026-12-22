"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/firebase/AuthContext"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { TIMINGS } from "@/lib/timetable"
import type { ScheduleData } from "@/lib/firebase/firestore"

export default function Schedule() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const [schedule, setSchedule] = useState<ScheduleData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState("")
  const [retry, setRetry] = useState(0)
  const [currentDay, setCurrentDay] = useState("")

  useEffect(() => {
    // Set current day
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    setCurrentDay(days[new Date().getDay()])
  }, [])

  useEffect(() => {
    let active = true
    async function fetchSchedule() {
      if (authLoading) return
      if (!user) {
        router.replace("/")
        return
      }
      setLoading(true)
      setError(null)
      try {
        const { getTeacherSchedule } = await import("@/lib/firebase/firestore")
        const data = await getTeacherSchedule(user.uid)
        if (active) setSchedule(data)
      } catch {
        if (active) setError("Could not load schedule")
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchSchedule()
    return () => { active = false }
  }, [user, authLoading, router, retry])

  const days = schedule?.days ?? []
  const focus = selected || (days.some(d => d.name === currentDay) ? currentDay : "Week")
  return (
    <div className="container mx-auto space-y-6 px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-3xl font-semibold">Class schedule</h1><p className="mt-2 text-muted-foreground">Today is {currentDay}</p></div>
        <Button variant="outline" disabled={!days.length} onClick={() => window.print()}>Print schedule</Button>
      </div>
      {loading || authLoading ? <p role="status">Loading your classes…</p> : error ?
        <Button onClick={() => setRetry(retry + 1)}>Retry loading schedule</Button> :
        !days.length ? <Card className="p-6">Ask your administrator to assign a timetable.</Card> : <>
          <nav aria-label="Select day" className="flex flex-wrap gap-2">
            {["Week", ...days.map(day => day.name)].map(name =>
              <Button key={name} aria-pressed={focus === name} variant={focus === name ? "default" : "outline"} onClick={() => setSelected(name)}>{name}</Button>)}
          </nav>
          <div className={focus === "Week" ? "grid gap-4 lg:grid-cols-2" : ""}>
            {days.filter(day => focus === "Week" || day.name === focus).map(day =>
              <Card key={day.name} className="p-5">
                <h2 className="mb-4 text-lg font-semibold">{day.name}{day.name === currentDay && <span className="ml-3 text-sm text-primary">Today</span>}</h2>
                {day.periods.map((subject, index) =>
                  <div key={index} className="grid grid-cols-[7rem_1fr] gap-4 border-t py-3 text-sm">
                    <span className="tabular-nums text-muted-foreground">{TIMINGS[index]?.split(" ")[0]}</span>
                    <span className={subject ? "break-words font-semibold" : "text-muted-foreground"}>{subject || (index === 2 ? "Break" : index === 5 ? "Lunch" : "Free")}</span>
                  </div>)}
              </Card>)}
          </div>
        </>}
    </div>
  )
}
