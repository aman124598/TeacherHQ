import { attendanceSummary, commitAttendance, type AttendanceEntry } from './attendance'
import {
  documentId,
  runTransaction,
  getFirestore,
  onSnapshot,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  addDoc,
  deleteDoc,
  Timestamp,
  type Firestore
} from 'firebase/firestore';
import { getFirebaseApp } from './config';
import type { AdminScope } from "../admin-scope"
import type { UserData } from './auth';

// Initialize Firestore - simple approach
let firestoreInstance: Firestore | null = null;

const getDb = (): Firestore => {
  if (!firestoreInstance) {
    firestoreInstance = getFirestore(getFirebaseApp());
  }
  return firestoreInstance;
};

// Admin pages use the same roster for counts, reports and schedule assignment.
export async function adminRoster(scope: AdminScope) {
  const filters = [where("organizationId", "==", scope.organizationId)]
  if (scope.branchId) filters.push(where("branchId", "==", scope.branchId))
  if (scope.departmentId) filters.push(where("departmentId", "==", scope.departmentId))
  const result = await getDocs(query(collection(getDb(), "users"), ...filters))
  return result.docs.map(row => ({ ...row.data(), uid: row.id } as UserData))
}

export async function adminRecords(scope: AdminScope) {
  const users = await adminRoster(scope)
  const attendance = collection(getDb(), "attendance")
  const org = where("organizationId", "==", scope.organizationId)
  if (scope.kind === "organization") {
    const members = new Set(users.map(member => member.uid))
    const result = await getDocs(query(attendance, org))
    const records = result.docs.filter(row => members.has(row.id)).map(row => {
      const summary = attendanceSummary(row.data())
      return { ...summary, id: row.id, records: summary.history }
    })
    return { users, records }
  }
  const records = []
  // A member can move branches. Use the current roster rather than old check-in metadata.
  for (let index = 0; index < users.length; index += 30) {
    const ids = users.slice(index, index + 30).map(member => member.uid)
    const result = await getDocs(query(attendance, org, where(documentId(), "in", ids)))
    for (const row of result.docs) {
      const summary = attendanceSummary(row.data())
      records.push({ ...summary, id: row.id, records: summary.history })
    }
  }
  return { users, records }
}

export async function adminQueue(organizationId: string) {
  const pending = async (name: string) => getDocs(query(collection(getDb(), name),
    where("organizationId", "==", organizationId), where("status", "==", "pending")))
  const [tasks, leaves] = await Promise.all([pending("tasks"), pending("leaves")])
  return {
    tasks: tasks.docs.map(row => ({ ...row.data(), id: row.id } as TaskData))
      .sort((a, b) => (a.dueDate?.seconds ?? Infinity) - (b.dueDate?.seconds ?? Infinity)),
    leaves: leaves.docs.map(row => ({ ...row.data(), id: row.id } as LeaveData))
      .sort((a, b) => a.startDate.localeCompare(b.startDate)),
  }
}

// --- User Management ---

export const getAllTeachers = async (organizationId?: string): Promise<UserData[]> => {
  try {
    const db = getDb();
    const usersRef = collection(db, 'users');
    const q = organizationId
      ? query(usersRef, where('role', '==', 'teacher'), where('organizationId', '==', organizationId))
      : query(usersRef, where('role', '==', 'teacher'));
    const snapshot = await getDocs(q);
    console.log('Fetched teachers from Firebase:', snapshot.docs.length);
    return snapshot.docs.map(d => ({
      ...d.data(),
      uid: d.id
    } as UserData));
  } catch (error) {
    throw error;
  }
};

export const getAllUsers = async (organizationId?: string): Promise<UserData[]> => {
  try {
    const db = getDb();
    const usersRef = collection(db, 'users');
    console.log('Attempting to fetch users from Firebase...');
    const snapshot = organizationId
      ? await getDocs(query(usersRef, where('organizationId', '==', organizationId)))
      : await getDocs(usersRef);
    console.log('Fetched users from Firebase:', snapshot.docs.length);

    return snapshot.docs.map(d => ({
      ...d.data(),
      uid: d.id
    } as UserData));
  } catch (error) {
    console.error('Error fetching all users:', error);
    return [];
  }
};

// Create a user document in Firestore if it doesn't exist
export const createUserIfNotExists = async (userData: UserData): Promise<{ success: boolean; created: boolean }> => {
  try {
    const db = getDb();
    const userRef = doc(db, 'users', userData.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      await setDoc(userRef, {
        ...userData,
        createdAt: Timestamp.now(),
        lastLoginAt: Timestamp.now()
      });
      console.log('Created new user in Firestore:', userData.uid);
      return { success: true, created: true };
    }

    // Update last login
    await updateDoc(userRef, { lastLoginAt: Timestamp.now() });
    return { success: true, created: false };
  } catch (error) {
    console.error('Error creating user document:', error);
    return { success: false, created: false };
  }
};

export interface ScheduleData {
  userId: string;
  days: {
    name: string;
    periods: string[];
  }[];
  updatedAt: any;
}

export const getTeacherSchedule = async (userId: string): Promise<ScheduleData | null> => {
  const db = getDb();
  const docRef = doc(db, 'schedules', userId);
  const docSnap = await getDoc(docRef);

  if (docSnap.exists()) {
    return docSnap.data() as ScheduleData;
  }
  return null;
};

export const updateTeacherSchedule = async (userId: string, scheduleData: any) => {
  try {
    const db = getDb();
    const docRef = doc(db, 'schedules', userId);
    await setDoc(docRef, {
      userId,
      ...scheduleData,
      updatedAt: Timestamp.now()
    }, { merge: true });
    return { success: true };
  } catch (error) {
    console.error('Error updating schedule:', error);
    return { success: false, error };
  }
};

// --- Task/Event Management ---

export interface TaskData {
  id?: string;
  organizationId?: string;
  title: string;
  description: string;
  assignedTo: string | 'all';
  dueDate: any;
  createdAt: any;
  type: 'task' | 'event' | 'notice';
  status: 'pending' | 'completed';
}

export const createTask = async (task: Omit<TaskData, 'id' | 'createdAt'>) => {
  try {
    const db = getDb();
    const tasksRef = collection(db, 'tasks');
    await addDoc(tasksRef, {
      ...task,
      createdAt: Timestamp.now(),
      status: 'pending'
    });
    return { success: true };
  } catch (error) {
    console.error('Error creating task:', error);
    return { success: false, error };
  }
};

export function watchAssignedTasks(userId: string, organizationId: string, onChange: (tasks: TaskData[]) => void, onError: (error: Error) => void) {
  const assigned = query(collection(getDb(), "tasks"), where("organizationId", "==", organizationId),
    where("assignedTo", "in", [userId, "all"]))
  return onSnapshot(assigned, result => {
    const tasks = result.docs.map(row => ({ ...row.data(), id: row.id } as TaskData))
    onChange(tasks.filter(task => task.status === "pending"))
  }, onError)
}

// --- Statistics ---

export function watchAttendance(userId: string, onChange: (stats: ReturnType<typeof attendanceSummary>) => void, onError: (error: Error) => void) {
  return onSnapshot(doc(getDb(), 'attendance', userId), snapshot => {
    onChange(attendanceSummary(snapshot.data()))
  }, onError)
}

export const getAttendanceStats = async (userId: string, organizationId?: string) => {
  try {
    const db = getDb();
    const docRef = doc(db, 'attendance', userId);
    const docSnap = await getDoc(docRef);
    if (organizationId && docSnap.exists() && docSnap.data().organizationId !== organizationId) return null;
    return attendanceSummary(docSnap.data());
  } catch (error) {
    console.error('Error fetching stats:', error);
    return null;
  }
};

// --- Personal Events Management ---

export interface EventData {
  id?: string;
  userId: string;
  date: any;
  title: string;
  description?: string;
  type: "exam" | "meeting" | "holiday" | "other";
  createdAt: any;
}

export const getUserEvents = async (userId: string): Promise<EventData[]> => {
  try {
    const db = getDb();
    const eventsRef = collection(db, 'events');
    const q = query(eventsRef, where('userId', '==', userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as EventData));
  } catch (error) {
    console.error('Error fetching user events:', error);
    return [];
  }
};

export const addUserEvent = async (event: Omit<EventData, 'id' | 'createdAt'>) => {
  try {
    const db = getDb();
    const eventsRef = collection(db, 'events');
    const docRef = await addDoc(eventsRef, {
      ...event,
      createdAt: Timestamp.now()
    });
    return { success: true, id: docRef.id };
  } catch (error) {
    console.error('Error adding event:', error);
    return { success: false, error };
  }
};

export const deleteUserEvent = async (eventId: string) => {
  try {
    const db = getDb();
    const docRef = doc(db, 'events', eventId);
    await deleteDoc(docRef);
    return { success: true };
  } catch (error) {
    console.error('Error deleting event:', error);
    return { success: false, error };
  }
};

// --- Personal Todos Management ---

export interface TodoData {
  id?: string;
  userId: string;
  text: string;
  completed: boolean;
  createdAt: any;
}

export const getUserTodos = async (userId: string): Promise<TodoData[]> => {
  const db = getDb();
  const todosRef = collection(db, 'todos');
  const q = query(todosRef, where('userId', '==', userId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as TodoData));
};

export const addUserTodo = async (todo: Omit<TodoData, 'id' | 'createdAt'>) => {
  try {
    const db = getDb();
    const todosRef = collection(db, 'todos');
    const docRef = await addDoc(todosRef, {
      ...todo,
      createdAt: Timestamp.now()
    });
    return { success: true, id: docRef.id };
  } catch (error) {
    console.error('Error adding todo:', error);
    return { success: false, error };
  }
};

export const updateUserTodo = async (todoId: string, data: Partial<TodoData>) => {
  try {
    const db = getDb();
    const docRef = doc(db, 'todos', todoId);
    await updateDoc(docRef, data);
    return { success: true };
  } catch (error) {
    console.error('Error updating todo:', error);
    return { success: false, error };
  }
};

export const deleteUserTodo = async (todoId: string) => {
  try {
    const db = getDb();
    const docRef = doc(db, 'todos', todoId);
    await deleteDoc(docRef);
    return { success: true };
  } catch (error) {
    console.error('Error deleting todo:', error);
    return { success: false, error };
  }
};

// --- Admin User Management ---

export const updateUser = async (userId: string, data: Partial<UserData>) => {
  try {
    const db = getDb();
    const docRef = doc(db, 'users', userId);
    await updateDoc(docRef, data);
    return { success: true };
  } catch (error) {
    console.error('Error updating user:', error);
    return { success: false, error };
  }
};

export async function saveMember(orgId: string, member: UserData, changes: Pick<UserData, "displayName" | "teacherId" | "branchId" | "departmentId" | "department" | "organizationRole">) {
  const db = getDb()
  const ref = doc(db, "users", member.uid)
  try {
    await runTransaction(db, async tx => {
      const current = (await tx.get(ref)).data()
      if (!current || current.organizationId !== orgId || current.organizationRole !== member.organizationRole ||
          current.branchId !== member.branchId || current.departmentId !== member.departmentId) {
        throw new Error("Membership changed. Refresh the directory.")
      }
      const branch = changes.branchId ? doc(db, "organizations", orgId, "branches", changes.branchId) : null
      const department = branch && changes.departmentId ? doc(branch, "departments", changes.departmentId) : null
      if (branch && !(await tx.get(branch)).exists()) throw new Error("Branch unavailable")
      if (department && !(await tx.get(department)).exists()) throw new Error("Department unavailable")
      if (branch && member.branchId !== changes.branchId) tx.update(branch, { updatedAt: Timestamp.now() })
      if (department && member.departmentId !== changes.departmentId) tx.update(department, { updatedAt: Timestamp.now() })
      tx.update(ref, changes)
    })
    return { success: true }
  } catch (error) { return { success: false, error } }
}

export const deleteUser = async (userId: string, organizationId: string) => {
  try {
    const db = getDb()
    const user = doc(db, "users", userId)
    const organization = doc(db, "organizations", organizationId)
    const attendance = doc(db, "attendance", userId)
    await runTransaction(db, async transaction => {
      const member = (await transaction.get(user)).data()
      const org = (await transaction.get(organization)).data()
      if (!org || member?.organizationId !== organizationId || org.adminId === userId ||
          member.organizationRole === "admin" || member.role === "admin") throw new Error("Protected account")
      const history = (await transaction.get(attendance)).data()
      if (history && history.organizationId !== organizationId) throw new Error("Attendance belongs to another organization")
      transaction.delete(user)
      transaction.delete(doc(db, "schedules", userId))
      if (history) transaction.delete(attendance)
      transaction.update(organization, { memberCount: Math.max(0, (org.memberCount ?? 1) - 1), updatedAt: Timestamp.now() })
    })
    return { success: true };
  } catch (error) {
    console.error('Error deleting user:', error);
    return { success: false, error };
  }
};

export const getUserById = async (userId: string): Promise<UserData | null> => {
  try {
    const db = getDb();
    const docRef = doc(db, 'users', userId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { ...docSnap.data(), uid: docSnap.id } as UserData;
    }
    return null;
  } catch (error) {
    console.error('Error fetching user:', error);
    return null;
  }
};

// --- Admin Task Management ---

export const getAllTasks = async (organizationId?: string): Promise<TaskData[]> => {
  try {
    const db = getDb();
    const tasksRef = collection(db, 'tasks');
    const snapshot = organizationId
      ? await getDocs(query(tasksRef, where('organizationId', '==', organizationId)))
      : await getDocs(tasksRef);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as TaskData));
  } catch (error) {
    throw error;
  }
};

export const updateTask = async (taskId: string, data: Partial<TaskData>) => {
  try {
    const db = getDb();
    const docRef = doc(db, 'tasks', taskId);
    await updateDoc(docRef, data);
    return { success: true };
  } catch (error) {
    console.error('Error updating task:', error);
    return { success: false, error };
  }
};

export const deleteTask = async (taskId: string) => {
  try {
    const db = getDb();
    const docRef = doc(db, 'tasks', taskId);
    await deleteDoc(docRef);
    return { success: true };
  } catch (error) {
    console.error('Error deleting task:', error);
    return { success: false, error };
  }
};

// --- Attendance Management ---

export type { AttendanceEntry } from './attendance'

// Mark attendance directly from client (with authenticated user)
export const markAttendance = async (
  userId: string,
  organizationId: string | null,
  branchId: string | null = null,
  departmentId: string | null = null,
  location?: { latitude: number; longitude: number; distance: number } | null
) => {
  try {
    const db = getDb();
    const currentDate = new Date();
    const dateStr = currentDate.toISOString().split('T')[0];
    const timeStr = currentDate.toLocaleTimeString('en-US', { hour12: true });

    // Create attendance entry with timestamp
    const attendanceEntry: AttendanceEntry = {
      date: dateStr,
      timeIn: timeStr,
      timestamp: Timestamp.now(),
      status: 'present',
      location: location || null,
      organizationId: organizationId || null,
      branchId: branchId || null,
      departmentId: departmentId || null,
    };

    if (!(await commitAttendance(db, userId, attendanceEntry))) {
      return { success: false, message: 'Attendance already marked for today', alreadyMarked: true }
    }

    // Log only the winning submission.
    await logActivity(userId, 'attendance_marked', {
      date: dateStr,
      time: timeStr,
      location: location ?? null,
    }, organizationId || undefined);

    return {
      success: true,
      message: 'Attendance marked successfully',
      data: {
        date: dateStr,
        time: timeStr,
      },
    };
  } catch (error) {
    console.error('Error marking attendance:', error);
    return { success: false, message: 'Error marking attendance', error };
  }
};

export const updateAttendance = async (userId: string, attendanceData: any) => {
  try {
    const db = getDb();
    const docRef = doc(db, 'attendance', userId);
    await setDoc(docRef, {
      userId,
      ...attendanceData,
      updatedAt: Timestamp.now()
    }, { merge: true });
    return { success: true };
  } catch (error) {
    console.error('Error updating attendance:', error);
    return { success: false, error };
  }
};

export const getAllAttendance = async (organizationId?: string) => {
  try {
    const db = getDb();
    const attendanceRef = collection(db, 'attendance');
    const snapshot = organizationId
      ? await getDocs(query(attendanceRef, where('organizationId', '==', organizationId)))
      : await getDocs(attendanceRef);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    console.error('Error fetching all attendance:', error);
    return [];
  }
};

// Get attendance for organization
export const getOrganizationAttendance = async (organizationId: string) => {
  try {
    const db = getDb();
    const attendanceRef = collection(db, 'attendance');
    const q = query(attendanceRef, where('organizationId', '==', organizationId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    console.error('Error fetching organization attendance:', error);
    return [];
  }
};

// Get user attendance history
export const getUserAttendanceHistory = async (userId: string) => {
  try {
    const db = getDb();
    const docRef = doc(db, 'attendance', userId);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        presentDays: data.presentDays || 0,
        absentDays: data.absentDays || 0,
        totalDays: data.totalDays || 0,
        records: data.records || [],
        lastMarked: data.lastMarked,
      };
    }

    return {
      presentDays: 0,
      absentDays: 0,
      totalDays: 0,
      records: [],
      lastMarked: null,
    };
  } catch (error) {
    console.error('Error fetching attendance history:', error);
    return null;
  }
};

// --- Activity Logging ---

export interface ActivityLog {
  id?: string;
  userId: string;
  organizationId?: string;
  action: string;
  details: any;
  timestamp: any;
  date: string;
}

// Log user activity
export const logActivity = async (
  userId: string,
  action: string,
  details: any,
  organizationId?: string
) => {
  try {
    const db = getDb();
    const activityRef = collection(db, 'activity_logs');
    await addDoc(activityRef, {
      userId,
      organizationId: organizationId || null,
      action,
      details,
      timestamp: Timestamp.now(),
      date: new Date().toISOString().split('T')[0],
    });
    return { success: true };
  } catch (error) {
    console.error('Error logging activity:', error);
    return { success: false, error };
  }
};

// Get user activity logs
export const getUserActivityLogs = async (userId: string, limit: number = 50) => {
  try {
    const db = getDb();
    const logsRef = collection(db, 'activity_logs');
    const q = query(logsRef, where('userId', '==', userId));
    const snapshot = await getDocs(q);

    const logs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as ActivityLog));

    // Sort by timestamp descending and limit
    return logs
      .sort((a, b) => {
        const timeA = a.timestamp?.seconds || 0;
        const timeB = b.timestamp?.seconds || 0;
        return timeB - timeA;
      })
      .slice(0, limit);
  } catch (error) {
    console.error('Error fetching activity logs:', error);
    return [];
  }
};

// Get organization activity logs
export const getOrganizationActivityLogs = async (organizationId: string, limit: number = 100) => {
  try {
    const db = getDb();
    const logsRef = collection(db, 'activity_logs');
    const q = query(logsRef, where('organizationId', '==', organizationId));
    const snapshot = await getDocs(q);

    const logs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as ActivityLog));

    // Sort by timestamp descending and limit
    return logs
      .sort((a, b) => {
        const timeA = a.timestamp?.seconds || 0;
        const timeB = b.timestamp?.seconds || 0;
        return timeB - timeA;
      })
      .slice(0, limit);
  } catch (error) {
    console.error('Error fetching organization activity logs:', error);
    return [];
  }
};

// --- Organization-scoped queries ---

// Get users by organization
export const getOrganizationUsers = async (organizationId: string): Promise<UserData[]> => {
  try {
    const db = getDb();
    const usersRef = collection(db, 'users');
    const q = query(usersRef, where('organizationId', '==', organizationId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({
      ...d.data(),
      uid: d.id
    } as UserData));
  } catch (error) {
    console.error('Error fetching organization users:', error);
    return [];
  }
};

// Get tasks by organization
export const getOrganizationTasks = async (organizationId: string): Promise<TaskData[]> => {
  try {
    const db = getDb();
    const tasksRef = collection(db, 'tasks');
    const q = query(tasksRef, where('organizationId', '==', organizationId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as TaskData));
  } catch (error) {
    console.error('Error fetching organization tasks:', error);
    return [];
  }
};

// Get events by organization
export const getOrganizationEvents = async (organizationId: string): Promise<EventData[]> => {
  try {
    const db = getDb();
    const eventsRef = collection(db, 'events');
    const q = query(eventsRef, where('organizationId', '==', organizationId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as EventData));
  } catch (error) {
    console.error('Error fetching organization events:', error);
    return [];
  }
};

// --- Leave Management ---

export interface LeaveData {
  id?: string;
  userId: string;
  userName?: string;
  organizationId: string;
  type: "sick" | "casual" | "half-day" | "other";
  reason: string;
  startDate: string;
  endDate: string;
  status: "pending" | "approved" | "rejected";
  appliedAt: any;
  updatedAt?: any;
}

export const applyForLeave = async (leave: Omit<LeaveData, 'id' | 'appliedAt' | 'status'>) => {
  try {
    const db = getDb();
    const leavesRef = collection(db, 'leaves');
    const docRef = await addDoc(leavesRef, {
      ...leave,
      status: "pending",
      appliedAt: Timestamp.now(),
      updatedAt: Timestamp.now()
    });
    return { success: true, id: docRef.id };
  } catch (error) {
    console.error('Error applying for leave:', error);
    return { success: false, error };
  }
};

export const getUserLeaves = async (userId: string): Promise<LeaveData[]> => {
  try {
    const db = getDb();
    const leavesRef = collection(db, 'leaves');
    const q = query(leavesRef, where('userId', '==', userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as LeaveData));
  } catch (error) {
    console.error('Error fetching user leaves:', error);
    return [];
  }
};

export const getOrganizationLeaves = async (organizationId: string): Promise<LeaveData[]> => {
  try {
    const db = getDb();
    const leavesRef = collection(db, 'leaves');
    const q = query(leavesRef, where('organizationId', '==', organizationId));
    const snapshot = await getDocs(q);

    // Manual sorting inside array since Firebase needs a composite index if we combine where and orderBy 
    const leaves = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as LeaveData));
    return leaves.sort((a, b) => {
      const timeA = a.appliedAt?.seconds || 0;
      const timeB = b.appliedAt?.seconds || 0;
      return timeB - timeA;
    });
  } catch (error) {
    throw error;
  }
};

export const updateLeaveStatus = async (leaveId: string, status: "approved" | "rejected", organizationId: string) => {
  try {
    const db = getDb();
    const docRef = doc(db, 'leaves', leaveId);
    await runTransaction(db, async transaction => {
      const leave = await transaction.get(docRef)
      if (leave.data()?.organizationId !== organizationId || leave.data()?.status !== 'pending') throw new Error('Request already reviewed')
      transaction.update(docRef, { status, updatedAt: Timestamp.now() })
    });
    return { success: true };
  } catch (error) {
    console.error('Error updating leave status:', error);
    return { success: false, error };
  }
};

