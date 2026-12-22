// Node 22.15+ and the loopback Firestore emulator used by test:attendance.
import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import { initializeApp, deleteApp } from "firebase/app"
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc } from "firebase/firestore"
import { adminScope, canOpen, inScope } from "../lib/admin-scope.ts"

const app = initializeApp({ projectId: "demo-attendance" }, "admin-test")
const db = getFirestore(app)
connectFirestoreEmulator(db, "127.0.0.1", 8585)
// Resolve only the local modules needed by the production Firestore helpers.
// Never initialize the application's configured Firebase project.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes("/lib/firebase/")) {
      if (specifier === "./config") return { shortCircuit: true, url: new URL("./admin-test-config.mjs", import.meta.url).href }
      if (specifier === "./attendance") return next("./attendance.ts", context)
    }
    return next(specifier, context)
  },
})
try {
  await fetch("http://127.0.0.1:8585/")
  const api = await import("../lib/firebase/firestore.ts")
  const orgs = await import("../lib/firebase/organizations.ts")
  const id = "test-" + Date.now()
  const org = { id, adminId: "owner", memberCount: 3 }
  const member = { uid: id + "-teacher", role: "teacher", organizationId: id, organizationRole: "teacher" }
  const full = adminScope({ ...member, uid: "owner" }, org)
  assert.equal(adminScope(member, org), null)
  assert.equal(adminScope({ ...member, organizationRole: "hod" }, org), null)
  assert.equal(canOpen(full, "/admin/users"), true)
  const branchAccess = adminScope({ ...member, organizationRole: "branch_admin", branchId: "west" }, org)
  assert.equal(canOpen(branchAccess, "/admin/attendance"), true)
  assert.equal(canOpen(branchAccess, "/admin/billing"), false)
  assert.equal(canOpen(branchAccess, "/admin/leaves"), false)
  assert.equal(canOpen(branchAccess, "/admin/tasks"), false)
  assert.equal(adminScope({ ...member, organizationRole: "admin", organizationId: "other" }, org), null)
  await setDoc(doc(db, "organizations", id), org)
  const campus = await orgs.createBranch(id, { name: "North", location: { latitude: 12, longitude: 77 }, locationRadius: 210 })
  const branchId = campus.branch.id
  const saved = (await orgs.getBranches(id))[0]
  assert.equal(saved.locationRadius, 210)
  assert.equal(saved.location.latitude, 12)
  const departmentId = (await orgs.createDepartment(id, branchId, { name: "Science" })).department.id
  const scope = adminScope({ ...member, organizationRole: "hod", branchId, departmentId }, org)
  assert.ok(canOpen(scope, "/admin/schedule/" + member.uid))
  assert.ok(!canOpen(scope, "/admin/users"))
  assert.ok(!inScope(scope, { ...member, branchId: "other", departmentId }))
  await setDoc(doc(db, "users", member.uid), member)
  await setDoc(doc(db, "users", id + "-other"), { ...member, branchId: "south" })
  assert.ok((await api.saveMember(id, member, { branchId, departmentId })).success)
  assert.equal((await api.adminRoster(scope)).length, 1)
  assert.ok(await orgs.deleteEmptyUnit(id, branchId, departmentId))
  assert.ok(await orgs.deleteEmptyUnit(id, branchId))
  await setDoc(doc(db, "attendance", member.uid), { organizationId: id, records: [{date:"2026-01-01", status:"present"}] })
  await setDoc(doc(db, "attendance", id + "-other"), { organizationId: id, records: [{ date:"2026-01-01", status:"absent" }] })
  const scoped = await api.adminRecords(scope)
  assert.equal(scoped.records.length, 1)
  assert.equal(scoped.records[0].present, 1)
  assert.equal((await api.adminRecords(full)).records.length, 2)
  assert.ok((await api.updateTeacherSchedule(member.uid, { days: [{ name:"Monday", periods:["Math"] }] })).success)
  assert.equal((await api.getTeacherSchedule(member.uid)).days[0].periods[0], "Math")
  const notice = { title: "Test", type: "notice", assignedTo: "all", organizationId: id, dueDate: null }
  await api.createTask({ ...notice, organizationId: id + "-other" })
  await api.createTask(notice)
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Assignment listener timed out")), 10000)
    const stop = api.watchAssignedTasks(member.uid, id, tasks => {
      stop()
      clearTimeout(timeout)
      if (tasks.length === 1 && tasks[0].organizationId === id) resolve()
      else reject(new Error("Unexpected assignments"))
    }, reject)
  })
  const leave = await api.applyForLeave({ userId:member.uid, organizationId:id, type:"casual", reason:"Test", startDate:"2026-03-01", endDate:"2026-03-02" })
  const queue = await api.adminQueue(id)
  assert.equal(queue.tasks.length, 1)
  assert.equal(queue.leaves.length, 1)
  await api.updateTask(queue.tasks[0].id, { status: "completed" })
  assert.ok((await api.updateLeaveStatus(leave.id, "approved", id)).success)
  assert.equal((await getDoc(doc(db, "leaves", leave.id))).data().status, "approved")
  assert.equal((await api.adminQueue(id)).tasks.length, 0)
  assert.equal((await api.adminQueue(id)).leaves.length, 0)
  assert.ok((await api.deleteUser(member.uid, id)).success)
  assert.equal((await getDoc(doc(db, "organizations", id))).data().memberCount, 2)
  assert.equal(await orgs.deleteEmptyUnit(id, branchId, departmentId), null)
  assert.equal(await orgs.deleteEmptyUnit(id, branchId), null)
  console.log("Admin integration checks passed")
} finally {
  hooks.deregister()
  await deleteApp(app)
}
