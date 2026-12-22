import { arrayUnion, doc, runTransaction, type Firestore, type DocumentData } from 'firebase/firestore'

export interface AttendanceEntry {
  date: string;
  timeIn: string;
  timestamp: any;
  status: string;
  location?: {
    latitude: number;
    longitude: number;
    distance: number;
  } | null;
  organizationId?: string | null;
  branchId?: string | null;
  departmentId?: string | null;
}

export function attendanceSummary(data: DocumentData = {}) {
  const history: AttendanceEntry[] = data.records ?? data.history ?? []
  const present = data.presentDays ?? data.present ?? history.filter(r => r.status === 'present').length
  const absent = data.absentDays ?? data.absent ?? history.filter(r => r.status === 'absent').length
  const total = data.totalDays ?? data.total ?? (present + absent)
  return { present, absent, total, percentage: total ? Math.round(100 * present / total) : 0, history }
}

// Firestore retries the callback on conflict. Keep side effects outside it.
export function commitAttendance(db: Firestore, userId: string, entry: AttendanceEntry) {
  const ref = doc(db, 'attendance', userId)
  return runTransaction(db, async tx => {
    const snapshot = await tx.get(ref)
    const data = snapshot.data()
    if (data?.organizationId && data.organizationId !== entry.organizationId) {
      throw new Error('Attendance belongs to a different organization')
    }
    const { history, present, absent, total } = attendanceSummary(data)
    if (history.some(record => record.date === entry.date)) return false

    tx.set(ref, {
      userId,
      organizationId: entry.organizationId ?? null,
      branchId: entry.branchId ?? null,
      departmentId: entry.departmentId ?? null,
      records: data?.records ? arrayUnion(entry) : [...history, entry],
      presentDays: present + 1,
      absentDays: absent,
      totalDays: total + 1,
      lastMarked: entry.timestamp,
      updatedAt: entry.timestamp,
      ...(!snapshot.exists() && { createdAt: entry.timestamp }),
    }, { merge: true })
    return true
  })
}
