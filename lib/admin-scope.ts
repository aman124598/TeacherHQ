import type { UserData } from "./firebase/auth"
import type { Organization } from "./firebase/organizations"

export type AdminScope = { organizationId: string; kind: "organization" | "branch" | "department"; branchId?: string; departmentId?: string }

export function adminScope(user: UserData | null, org: Organization | null): AdminScope | null {
  if (!org?.id || !user?.uid || user.organizationId !== org.id) return null
  const organizationId = org.id
  const { branchId, departmentId, organizationRole } = user
  if (organizationRole === "branch_admin" || organizationRole === "hod") {
    if (!branchId || branchId === "none") return null
    if (organizationRole === "branch_admin") return { organizationId, kind: "branch", branchId }
    if (!departmentId || departmentId === "none") return null
    return { organizationId, kind: "department", branchId, departmentId }
  }
  if (org.adminId === user.uid || organizationRole === "admin" || user.role === "admin") {
    return { organizationId, kind: "organization" }
  }
  return null
}

export function inScope(scope: AdminScope | null, member: Partial<UserData> | null) {
  return !!scope && member?.organizationId === scope.organizationId &&
    (!scope.branchId || member.branchId === scope.branchId) &&
    (!scope.departmentId || member.departmentId === scope.departmentId)
}

export function canOpen(scope: AdminScope | null, path: string) {
  if (!scope) return false
  if (scope.kind === "organization") return true
  return ["/admin", "/admin/attendance", "/admin/stats", "/admin/schedule"].includes(path) ||
    path.startsWith("/admin/schedule/")
}
