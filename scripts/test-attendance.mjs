import assert from 'node:assert/strict'
import { initializeApp, deleteApp } from 'firebase/app'
import { connectFirestoreEmulator, getFirestore, getDocFromServer, doc, setDoc, Timestamp } from 'firebase/firestore'
import { commitAttendance, attendanceSummary } from '../lib/firebase/attendance.ts'

// Always use loopback, independent of environment variables and app config.
const clients = Array.from({ length: 8 }, (_, i) => {
  const app = initializeApp({ projectId: 'demo-attendance' }, 'client-' + i)
  const db = getFirestore(app)
  connectFirestoreEmulator(db, '127.0.0.1', 8585)
  return db
})
const run = Date.now()
const ref = id => doc(clients[0], 'attendance', run + '-' + id)
const entry = { date: '2026-01-02', timeIn: '08:00', status: 'present', organizationId: 'school' }
const mark = (i, id) => commitAttendance(clients[i % clients.length], ref(id).id, {
  ...entry, timestamp: Timestamp.now(), timeIn: String(i),
})
const read = async id => attendanceSummary((await getDocFromServer(ref(id))).data())
try {
  await fetch('http://127.0.0.1:8585/')
  await setDoc(ref('legacy'), { present: 1, total: 1, history: [{ ...entry, date: '2026-01-01' }] })
  const start = performance.now()
  const ids = Array.from({ length: 100 }, (_, i) => i)
  const results = await Promise.all([...ids, ...Array(8).fill('same'), ...Array(8).fill('legacy')]
    .map((id, i) => mark(i, id)))
  const elapsed = Math.round(performance.now() - start)
  assert.equal(results.filter(Boolean).length, 102)
  await Promise.all([...ids, 'same', 'legacy'].map(async id => {
    const stats = await read(id)
    const expected = id === 'legacy' ? 2 : 1
    assert.equal(stats.history.length, expected)
    assert.equal(stats.total, expected)
    assert.equal(stats.present, expected)
    assert.equal(stats.history.filter(r => r.date === entry.date).length, 1)
  }))
  assert.equal(await mark(1, 'same'), false)
  console.log('116 concurrent submissions, 102 unique saves, 14 duplicates in ' + elapsed + ' ms. All records verified.')
} finally {
  await Promise.all(clients.map(db => deleteApp(db.app)))
}
