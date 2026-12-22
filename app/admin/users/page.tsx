"use client"

import { toast } from "@/hooks/use-toast"

import { useSearchParams } from "next/navigation"
import { Suspense, useEffect, useState } from "react"
import { adminRoster, saveMember, deleteUser } from "@/lib/firebase/firestore"
import { UserData } from "@/lib/firebase/auth"
import { useAuth } from "@/lib/firebase/AuthContext"
import { getPlanDetails } from "@/lib/config/plans"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Search, Calendar, BarChart2, Pencil, Trash2, Loader2, RefreshCw, UserPlus, Building2, Layers } from "lucide-react"
import { getBranches, getDepartmentsOnBranch, Branch, Department } from "@/lib/firebase/organizations"
import Link from "next/link"

export default function ManageUsersPage() {
  return <Suspense fallback={<p>Loading members...</p>}><Directory/></Suspense>
}

function Directory() {
  const params = useSearchParams()
  const deptId = params.get("deptId")
  const [role, setRole] = useState("all")
  const { organization, user: account, refreshUserData } = useAuth()
  const [users, setUsers] = useState<UserData[]>([])
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [editingUser, setEditingUser] = useState<UserData | null>(null)
  const [deletingUser, setDeletingUser] = useState<UserData | null>(null)
  const [saving, setSaving] = useState(false)
  const [editForm, setEditForm] = useState({
    displayName: "",
    email: "",
    organizationRole: "teacher" as NonNullable<UserData["organizationRole"]>,
    teacherId: "",
    department: "",
    branchId: "",
    departmentId: ""
  })

  const [availableBranches, setAvailableBranches] = useState<Branch[]>([])
  const [availableDepartments, setAvailableDepartments] = useState<Department[]>([])

  const loadInitialData = async () => {
    setLoading(true)
    setFailed(false)
    try {
      if (!organization?.id) return
      const [allUsers, branches] = await Promise.all([
        adminRoster({ kind: "organization", organizationId: organization.id }),
        getBranches(organization.id)
      ])
      const departments = await Promise.all(branches.map(branch => getDepartmentsOnBranch(organization.id, branch.id)))
      setUsers(allUsers)
      setAvailableBranches(branches)
      setAvailableDepartments(departments.flat())
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadInitialData()
  }, [organization?.id])

  const departmentNames = new Map(availableDepartments.map(d => [d.id, d.name]))
  const filteredUsers = users.filter(user => (!deptId || user.departmentId === deptId) &&
    (role === "all" || (user.organizationRole || user.role) === role)).filter(user =>
    user.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (user.teacherId && String(user.teacherId).includes(searchTerm))
  )

  const handleEditClick = (user: UserData) => {
    setEditingUser(user)
    setEditForm({
      displayName: user.displayName || "",
      email: user.email || "",
      organizationRole: user.organizationRole || "teacher",
      teacherId: user.teacherId || "",
      department: user.department || "",
      branchId: user.branchId || "",
      departmentId: user.departmentId || ""
    })
  }

  const handleSaveEdit = async () => {
    if (!editingUser || !organization) return
    setSaving(true)

    const { displayName, organizationRole, teacherId } = editForm
    const branchId = editForm.branchId === "none" ? "" : editForm.branchId
    const departmentId = editForm.departmentId === "none" ? "" : editForm.departmentId
    const department = availableDepartments.find(d => d.id === departmentId && d.branchId === branchId)
    if (!displayName.trim() || (departmentId && !department) ||
        (branchId && !availableBranches.some(b => b.id === branchId)) ||
        (organizationRole === "branch_admin" && !branchId) || (organizationRole === "hod" && !department)) {
      setSaving(false)
      toast({ title: "Check name, branch and department for this role.", variant: "destructive" })
      return
    }
    const changes = {
      displayName: displayName.trim(), teacherId: teacherId.trim(), branchId, departmentId,
      department: department?.name ?? (editingUser.departmentId ? "" : editForm.department),
      ...(editingUser.uid !== account?.uid && editingUser.role !== "admin" && editingUser.uid !== organization?.adminId &&
        editingUser.organizationRole !== "admin" && { organizationRole }),
    }
    const result = await saveMember(organization.id, editingUser, changes)

    if (result.success) {
      // Update local state
      setUsers(users.map(u =>
        u.uid === editingUser.uid ? { ...u, ...changes } : u
      ))
      setEditingUser(null)
      toast({ title: "Member updated" })
    } else {
      toast({ title: "Failed to update user", variant: "destructive" })
    }

    setSaving(false)
  }

  const handleDeleteClick = (user: UserData) => {
    setDeletingUser(user)
  }

  const handleConfirmDelete = async () => {
    if (!deletingUser || !organization || account?.uid === deletingUser.uid) return
    setSaving(true)

    const result = await deleteUser(deletingUser.uid, organization.id)

    if (result.success) {
      setUsers(users.filter(u => u.uid !== deletingUser.uid))
      setDeletingUser(null)
      toast({ title: "Profile and attendance removed" })
      void refreshUserData()
    } else {
      toast({ title: "Failed to delete user", variant: "destructive" })
    }

    setSaving(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            People
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-muted-foreground italic">
              Organization: <span className="font-bold text-gray-700 dark:text-gray-300">{organization?.name || "Loading..."}</span>
            </p>
            <Badge variant="outline" className="bg-blue-50 text-blue-600 border-blue-200 uppercase text-[10px]">
              {organization?.plan || "starter"}
            </Badge>
          </div>
        </div>

        {/* Usage Progress */}
        <div className="flex-1 max-w-xs mx-4 hidden lg:block">
          <div className="flex justify-between text-xs mb-1">
            <span className="text-muted-foreground italic">Staff Usage</span>
            <span className="font-bold">{users.length} / {getPlanDetails(organization?.plan).maxMembers === Infinity ? "∞" : getPlanDetails(organization?.plan).maxMembers}</span>
          </div>
          <Progress
            value={(users.length / getPlanDetails(organization?.plan).maxMembers) * 100}
            className={`h-1.5 ${users.length >= getPlanDetails(organization?.plan).maxMembers ? "bg-red-100" : ""}`}
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Refresh members" onClick={loadInitialData}
            disabled={loading}
            className="shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
          <div className="relative w-full md:w-64">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search users..."
              className="pl-8 bg-white dark:bg-slate-800"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select value={role} onValueChange={setRole}>
          <SelectTrigger aria-label="Filter by role" className="w-48"><SelectValue/></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            <SelectItem value="teacher">Teachers</SelectItem>
            <SelectItem value="branch_admin">Branch admins</SelectItem>
            <SelectItem value="hod">Department heads</SelectItem>
            <SelectItem value="admin">Admins</SelectItem>
          </SelectContent>
        </Select>
        {deptId && <Link href="/admin/users" className="text-sm text-primary">Clear department filter</Link>}
        <span className="text-sm text-muted-foreground">{filteredUsers.length} members</span>
        <Button className="ml-auto" asChild><Link href="/org/members"><UserPlus/>Invite members</Link></Button>
      </div>
      {failed && <p role="alert">Unable to refresh members. Check your connection and retry.</p>}
      <Card className="bg-card">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50/50 dark:bg-slate-800 hover:bg-gray-50/50 dark:hover:bg-slate-800">
                <TableHead>User Info</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Teacher ID</TableHead>
                <TableHead>Department</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="h-5 w-5 animate-spin text-purple-600" />
                      Loading users...
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">
                    No users found
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((user) => (
                  <TableRow key={user.uid} className="group hover:bg-gray-50 dark:hover:bg-slate-700/30 transition-colors">
                    <TableCell>
                      <div>
                        <div className="font-medium dark:text-white">{user.displayName || "Unknown"}</div>
                        <div className="text-xs text-muted-foreground">{user.email}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={user.role === 'admin' ? "default" : "secondary"} className={user.role === 'admin' ? "bg-purple-500" : ""}>
                        {user.role === "admin" ? "Platform admin" : (user.organizationRole || "teacher").replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-sm dark:text-gray-300">
                      {user.teacherId || "-"}
                    </TableCell>
                    <TableCell className="dark:text-gray-300">
                      {departmentNames.get(user.departmentId || "") || user.department || "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleEditClick(user)}
                          className="h-8 border-purple-200 hover:bg-purple-50 hover:text-purple-600 dark:border-purple-900 dark:hover:bg-purple-900/30"
                        >
                          <Pencil className="h-3 w-3 mr-1" />
                          Edit
                        </Button>
                        <Button asChild size="sm" variant="outline" className="h-8 border-blue-200 hover:bg-blue-50 hover:text-blue-600 dark:border-blue-900 dark:hover:bg-blue-900/30">
                          <Link href={`/admin/schedule/${user.uid}`}>
                            <Calendar className="h-4 w-4 mr-1" />
                            Schedule
                          </Link>
                        </Button>
                        <Button asChild size="sm" variant="outline" className="h-8 border-green-200 hover:bg-green-50 hover:text-green-600 dark:border-green-900 dark:hover:bg-green-900/30">
                          <Link href={`/admin/stats?userId=${user.uid}`}>
                            <BarChart2 className="h-4 w-4 mr-1" />
                            Stats
                          </Link>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={user.uid === account?.uid || user.uid === organization?.adminId || user.organizationRole === "admin" || user.role === "admin"}
                          aria-label={"Delete profile for " + user.displayName}
                          onClick={() => handleDeleteClick(user)}
                          className="h-8 border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-red-900 dark:hover:bg-red-900/30"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Edit User Dialog */}
      <Dialog open={!!editingUser} onOpenChange={() => setEditingUser(null)}>
        <DialogContent className="sm:max-w-md dark:bg-slate-800">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>
              Update user information. Changes will sync to Firebase.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Display Name</Label>
              <Input
                value={editForm.displayName}
                onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                className="dark:bg-slate-900"
              />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input
                type="email"
                value={editForm.email}
                readOnly aria-label="Sign-in email (read only)"
                className="dark:bg-slate-900"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={editForm.organizationRole}
                  disabled={editingUser?.uid === account?.uid || editingUser?.role === "admin" || editingUser?.organizationRole === "admin" || editingUser?.uid === organization?.adminId}
                  onValueChange={value => {
                    if (value === "teacher" || value === "branch_admin" || value === "hod")
                      setEditForm({ ...editForm, organizationRole: value })
                  }}>
                  <SelectTrigger className="dark:bg-slate-900">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="teacher">Teacher</SelectItem>
                    {editingUser?.organizationRole === "admin" && <SelectItem value="admin">Organization admin</SelectItem>}
                    <SelectItem value="branch_admin">Branch Admin</SelectItem>
                    <SelectItem value="hod">HOD</SelectItem>

                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Teacher ID</Label>
                <Input
                  value={editForm.teacherId}
                  onChange={(e) => setEditForm({ ...editForm, teacherId: e.target.value })}
                  className="dark:bg-slate-900"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Campus Branch</Label>
                <Select
                  value={editForm.branchId}
                  onValueChange={(val) => setEditForm({ ...editForm, branchId: val, departmentId: "none" })}
                >
                  <SelectTrigger className="dark:bg-slate-900">
                    <SelectValue placeholder="Select Branch" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None / Central</SelectItem>
                    {availableBranches.map(b => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Department</Label>
                <Select
                  disabled={!editForm.branchId || editForm.branchId === "none"} value={editForm.departmentId}
                  onValueChange={(val) => setEditForm({ ...editForm, departmentId: val })}
                >
                  <SelectTrigger className="dark:bg-slate-900">
                    <SelectValue placeholder="Select Dept" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {availableDepartments
                      .filter(d => d.branchId === editForm.branchId)
                      .map(d => (
                        <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                      ))
                    }
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingUser(null)}>Cancel</Button>
            <Button
              onClick={handleSaveEdit}
              disabled={saving || !editForm.displayName.trim()}
              className="bg-indigo-700 text-white hover:bg-indigo-800"
            >
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deletingUser} onOpenChange={() => setDeletingUser(null)}>
        <DialogContent className="sm:max-w-md dark:bg-slate-800">
          <DialogHeader>
            <DialogTitle className="text-red-600">Delete User</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingUser?.displayName}</strong>?
              This permanently removes their profile, schedule and attendance. Their Firebase sign-in account remains.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeletingUser(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={saving}
            >
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Trash2 className="h-4 w-4 mr-2" />}
              Delete User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
