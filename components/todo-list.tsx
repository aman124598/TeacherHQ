"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Trash2 } from "lucide-react"

import { useAuth } from "@/lib/firebase/AuthContext"
import { getUserTodos, addUserTodo, updateUserTodo, deleteUserTodo } from "@/lib/firebase/firestore"

interface Todo {
  id: string
  text: string
  completed: boolean
}

export default function TodoList() {
  const { user } = useAuth()
  const [todos, setTodos] = useState<Todo[]>([])
  const [newTodo, setNewTodo] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [pending, setPending] = useState("")

  useEffect(() => {
    if (!user) return
    let active = true
    getUserTodos(user.uid).then(data => {
      if (active) setTodos(data.map(t => ({ id: t.id!, text: t.text, completed: t.completed })))
    }).catch(() => {
      if (active) setError("Could not load tasks. Reload to retry.")
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user?.uid])

  async function addTodo(e: React.FormEvent) {
    e.preventDefault()
    const text = newTodo.trim()
    if (!text || !user || pending || loading) return
    setPending("add")
    setError("")
    try {
      const result = await addUserTodo({ userId: user.uid, text, completed: false })
      const id = result.id
      if (!result.success || !id) throw result.error
      setTodos(current => [{ id, text, completed: false }, ...current])
      setNewTodo("")
    } catch {
      setError("Task was not saved. Try adding it again.")
    } finally { setPending("") }
  }

  async function changeTodo(todo: Todo, remove = false) {
    if (pending) return
    setError("")
    setPending(todo.id)
    try {
      const result = remove ? await deleteUserTodo(todo.id) : await updateUserTodo(todo.id, { completed: !todo.completed })
      if (!result.success) throw result.error
      setTodos(current => remove ? current.filter(t => t.id !== todo.id) :
        current.map(t => t.id === todo.id ? { ...t, completed: !todo.completed } : t))
    } catch {
      setError("The change could not be saved. Please retry.")
    } finally { setPending("") }
  }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <p className="text-sm text-muted-foreground" role="status">{loading ? "Loading tasks..." : todos.filter(t => t.completed).length + " of " + todos.length + " done"}</p>
      <form onSubmit={addTodo} className="flex gap-2">
        <Input
          type="text" aria-label="New task" disabled={pending === "add"}
          value={newTodo}
          onChange={(e) => setNewTodo(e.target.value)}
          placeholder="Add a new task..."
          className="flex-1"
        />
        <Button type="submit" disabled={loading || !!pending || !newTodo.trim()}>Add</Button>
      </form>

      <div className="space-y-2">
        {loading ? null : todos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <p className="text-muted-foreground">No tasks yet</p>
            <p className="text-sm text-muted-foreground mt-1">Add your first task above to get started!</p>
          </div>
        ) : (
          todos.map((todo) => (
            <div key={todo.id} className="flex items-center justify-between p-3 border rounded-md bg-card">
              <div className="flex items-center gap-2">
                <Checkbox id={`todo-${todo.id}`} checked={todo.completed} disabled={!!pending} onCheckedChange={() => changeTodo(todo)} />
                <label
                  htmlFor={`todo-${todo.id}`}
                  className={`break-all text-sm ${todo.completed ? "line-through text-muted-foreground" : ""}`}
                >
                  {todo.text}
                </label>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={"Delete " + todo.text} disabled={!!pending} onClick={() => changeTodo(todo, true)}
                className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
