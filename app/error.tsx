"use client"

import Link from "next/link"
import { RefreshCw, House, CircleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function PageError({ reset }: { reset: () => void }) {
  return <main className="grid min-h-screen place-items-center p-5">
    <section role="alert" className="max-w-md rounded-3xl border bg-card p-8 shadow-sm">
      <CircleAlert className="mb-6 rounded-2xl bg-accent p-3 text-primary" size={52}/>
      <h1 className="text-2xl font-bold tracking-tight">This page couldn’t load</h1>
      <p className="my-4 text-sm text-muted-foreground">Try opening it again. If you just submitted a form, check whether your changes were saved before submitting again.</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={reset}><RefreshCw/>Try again</Button>
        <Button variant="outline" asChild><Link href="/"><House/>Home</Link></Button>
      </div>
    </section>
  </main>
}
