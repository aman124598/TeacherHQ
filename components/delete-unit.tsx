"use client"

import { useState } from "react"
import { Trash2 } from "lucide-react"
import { toast } from "@/hooks/use-toast"
import { deleteEmptyUnit } from "@/lib/firebase/organizations"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog"

export function DeleteUnit({ name, orgId, branchId, departmentId, onDeleted }: {
  name: string; orgId: string; branchId: string; departmentId?: string; onDeleted: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState("")
  async function remove() {
    setSaving(true)
    try {
      const reason = await deleteEmptyUnit(orgId, branchId, departmentId)
      if (reason) return setError(reason)
      setOpen(false)
      onDeleted()
      toast({ title: name + " removed" })
    } catch {
      setError("Unable to delete. Refresh and check your permissions.")
    } finally { setSaving(false) }
  }
  return <Dialog open={open} onOpenChange={next => { if (!saving) { setOpen(next); setError("") } }}>
    <DialogTrigger asChild><Button aria-label={"Delete " + name} size="icon" variant="ghost" className="text-red-600"><Trash2/></Button></DialogTrigger>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Delete {name}?</DialogTitle>
        <DialogDescription>Only an empty {departmentId ? "department" : "branch"} can be deleted. This is permanent.</DialogDescription>
      </DialogHeader>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <DialogFooter>
        <Button variant="outline" disabled={saving} onClick={() => setOpen(false)}>Cancel</Button>
        <Button variant="destructive" disabled={saving} onClick={remove}>{saving ? "Checking..." : "Delete"}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
}
