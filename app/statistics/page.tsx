"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ChevronLeft, ChevronRight, BarChart4, Calendar, CheckCircle, Clock, XCircle, Download } from "lucide-react"
import { Progress } from "@/components/ui/progress"
import { Button } from "@/components/ui/button"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import Papa from "papaparse"
import { watchAttendance } from "@/lib/firebase/firestore"
import { attendanceSummary } from "@/lib/firebase/attendance"
import { useAuth } from "@/lib/firebase/AuthContext"

export default function Statistics() {
  const { user, loading } = useAuth()
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState("")
  const [isMounted, setIsMounted] = useState(false)

  const [summary, setSummary] = useState<ReturnType<typeof attendanceSummary> | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setSummary(null)
    setFailed(false)
    if (user) return watchAttendance(user.uid, setSummary, () => setFailed(true))
  }, [user])

  const stats = summary ?? attendanceSummary()
  const months = new Map<string, { month: string, present: number, absent: number }>()
  const days = new Map<string, string>()
  for (const { date, status } of stats.history) {
    if (!date || (status !== "present" && status !== "absent")) continue
    days.set(date, status)
    const month = date.slice(0, 7)
    const row = months.get(month) ?? { month, present: 0, absent: 0 }
    row[status]++
    months.set(month, row)
  }
  const attendanceData = { ...stats, monthlyData: Array.from(months.values()).sort((a, b) => a.month.localeCompare(b.month)) }
  const today = new Date()
  const now = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + offset, 1))
  function changeMonth(value: number) {
    setSelected("")
    setOffset(value)
  }
  const monthKey = now.toISOString().slice(0, 7)
  const first = new Date(monthKey + "-01T00:00:00Z").getUTCDay()
  const length = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate()
  const denominator = stats.total || 1

  useEffect(() => {
    setIsMounted(true)
  }, [])

  const exportPDF = () => {
    const doc = new jsPDF()
    doc.setFontSize(20)
    doc.text("Attendance Report", 14, 22)
    doc.setFontSize(12)
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 32)
    
    // Overview Table
    autoTable(doc, {
      startY: 40,
      head: [['Metric', 'Value']],
      body: [
        ['Present Days', attendanceData.present],
        ['Absent Days', attendanceData.absent],
        ['Attendance Rate', `${Math.round((attendanceData.present / denominator) * 100)}%`]
      ],
    })

    // Monthly Data Table
    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 15,
      head: [['Month', 'Present', 'Absent']],
      body: attendanceData.monthlyData.map(m => [m.month, m.present, m.absent]),
    })

    doc.save("attendance_report.pdf")
  }

  const exportCSV = () => {
    // Generate CSV for monthly data
    const csv = Papa.unparse(attendanceData.monthlyData)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement("a")
    const url = URL.createObjectURL(blob)
    link.setAttribute("href", url)
    link.setAttribute("download", "attendance_monthly_data.csv")
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  if (!isMounted) return null

  // Show loading state while auth is being determined
  if (failed || (!loading && !user)) return <p className="p-8">Statistics unavailable. Sign in or reload to retry.</p>
  if (loading || !summary) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin h-10 w-10 border-4 border-green-600 border-t-transparent rounded-full"></div>
          <p className="text-muted-foreground">Loading statistics...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto space-y-6 px-4 py-6 sm:px-8 sm:py-10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div className="flex items-center">
          <div className="mr-4 rounded-2xl bg-indigo-700 p-3">
            <BarChart4 className="h-7 w-7 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-foreground">
              Attendance Statistics
            </h1>
            <p className="text-muted-foreground">Track your attendance performance</p>
          </div>
        </div>
        
        <div className="flex gap-2">
          <Button disabled={!months.size} onClick={exportCSV} variant="outline" className="border-green-200 text-green-700 hover:bg-green-50">
             <Download className="mr-2 h-4 w-4" /> Export CSV
          </Button>
          <Button onClick={exportPDF} className="bg-green-600 hover:bg-green-700">
             <Download className="mr-2 h-4 w-4" /> Export PDF
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Card className="border-l-4 border-l-blue-500 bg-card">
          <CardContent className="pt-6">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-muted-foreground">Present Days</span>
              <CheckCircle className="h-5 w-5 text-green-500" />
            </div>
            <div className="text-3xl font-bold dark:text-white">{attendanceData.present}</div>
            <Progress
              value={(attendanceData.present / denominator) * 100}
              className="h-1.5 mt-2"
            />
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-red-500 bg-card">
          <CardContent className="pt-6">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-muted-foreground">Absent Days</span>
              <XCircle className="h-5 w-5 text-red-500" />
            </div>
            <div className="text-3xl font-bold dark:text-white">{attendanceData.absent}</div>
            <Progress
              value={(attendanceData.absent / denominator) * 100}
              className="h-1.5 mt-2 bg-red-100 dark:bg-red-900/30"
            />
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-green-500 bg-card">
          <CardContent className="pt-6">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-muted-foreground">Attendance Rate</span>
              <Calendar className="h-5 w-5 text-blue-500" />
            </div>
            <div className="text-3xl font-bold dark:text-white">
              {Math.round((attendanceData.present / denominator) * 100)}%
            </div>
            <div className="text-sm text-muted-foreground mt-2">
              {attendanceData.present} out of {attendanceData.present + attendanceData.absent} days
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-purple-500 bg-card">
          <CardContent className="pt-6">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-muted-foreground">Recorded Days</span>
              <Clock className="h-5 w-5 text-purple-500" />
            </div>
            <div className="text-3xl font-bold dark:text-white">{stats.total}</div>
            <div className="text-sm text-muted-foreground mt-2">Across all months</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="bg-card">
          <CardHeader>
            <CardTitle className="dark:text-white">Monthly Attendance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {!months.size && <p>No dated attendance records yet.</p>}
              {attendanceData.monthlyData.map((month, index) => (
                <div key={index}>
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium dark:text-slate-200">{month.month}</span>
                    <div className="text-sm text-muted-foreground">
                      {month.present} present, {month.absent} absent
                    </div>
                  </div>
                  <div className="flex h-2 mb-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className="bg-green-500 rounded-l-full"
                      style={{ width: `${(month.present / (month.present + month.absent)) * 100}%` }}
                    />
                    <div
                      className="bg-red-400"
                      style={{ width: `${(month.absent / (month.present + month.absent)) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader>
            <div className="flex items-center justify-between">
              <Button size="icon" variant="outline" aria-label="Previous month" onClick={() => changeMonth(offset - 1)}><ChevronLeft/></Button>
              <CardTitle aria-live="polite" className="text-base">{now.toLocaleDateString("en", {month:"long",year:"numeric",timeZone:"UTC"})}</CardTitle>
              <Button size="icon" variant="outline" aria-label="Next month" disabled={!offset} onClick={() => changeMonth(offset + 1)}><ChevronRight/></Button>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              {months.has(monthKey) ? "Select a day to see attendance (UTC)" : "No records this month (UTC)"}
              {offset !== 0 && <Button variant="link" onClick={() => changeMonth(0)}>Today</Button>}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-2">
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map(label => <span key={label} className="text-center">{label}</span>)}
              {Array.from({ length }, (_, i) => {
                const date = monthKey + "-" + String(i + 1).padStart(2, "0")
                const status = days.get(date)
                const color = status === "present" ? "bg-green-100 text-green-800" :
                  status === "absent" ? "bg-red-100 text-red-800" : "bg-muted text-muted-foreground"
                return <button aria-label={date + ", " + (status ?? "No record")} aria-pressed={selected === date} onClick={() => setSelected(date)} key={date} title={status ?? "No record"} style={{ gridColumnStart: i ? undefined : first + 1 }}
                  className={"h-10 hover:brightness-95 aria-pressed:ring-2 aria-pressed:ring-primary rounded-md grid place-items-center text-sm " + color}>{i + 1}</button>
              })}
            </div>
            <div role="status" className="mt-4 flex justify-between rounded-xl bg-muted p-3 text-sm">
              {selected ? <>{selected}<strong className="capitalize">{days.get(selected) ?? "No record"}</strong></> :
                <><span>{months.get(monthKey)?.present ?? 0} present</span><span>{months.get(monthKey)?.absent ?? 0} absent</span></>}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6 bg-card">
        <CardHeader>
          <CardTitle className="dark:text-white">Attendance Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="flex items-center dark:text-slate-200">
                  <span className="w-3 h-3 bg-green-500 rounded-full inline-block mr-2"></span>
                  Present Days
                </span>
                <span className="dark:text-white">{attendanceData.present}</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-slate-700 rounded-full h-2.5">
                <div
                  className="bg-green-500 h-2.5 rounded-full"
                  style={{
                    width: `${(attendanceData.present / denominator) * 100}%`,
                  }}
                ></div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="flex items-center dark:text-slate-200">
                  <span className="w-3 h-3 bg-red-500 rounded-full inline-block mr-2"></span>
                  Absent Days
                </span>
                <span className="dark:text-white">{attendanceData.absent}</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-slate-700 rounded-full h-2.5">
                <div
                  className="bg-red-500 h-2.5 rounded-full"
                  style={{
                    width: `${(attendanceData.absent / denominator) * 100}%`,
                  }}
                ></div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
