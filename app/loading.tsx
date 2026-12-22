import { School } from "lucide-react"

export default function Loading() {
  return <div role="status" className="grid min-h-[60vh] place-items-center">
    <div className="flex items-center gap-3 font-semibold"><School className="animate-pulse text-primary"/>Loading TeacherHQ…</div>
  </div>
}
