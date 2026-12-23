"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Search, UserRound, ArrowUpRight } from "lucide-react"
import { canOpen, type AdminScope } from "@/lib/admin-scope"
import { Command, CommandInput, CommandItem, CommandGroup, CommandList, CommandEmpty } from "./ui/command"
import { Dialog, DialogContent, DialogTitle, DialogTrigger, DialogDescription } from "./ui/dialog"
import { teacherLinks, adminLinks } from "./navigation"

export function QuickJump({ scope }: { scope: AdminScope | null }) {
  const [open, setOpen] = useState(false)
  const [modifier, setModifier] = useState("Ctrl")
  const trigger = useRef<HTMLButtonElement>(null)
  const router = useRouter()
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setModifier("⌘")
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && trigger.current?.getClientRects().length) {
        event.preventDefault()
        if (!event.repeat) setOpen(value => !value)
      }
    }
    window.addEventListener("keydown", shortcut)
    return () => window.removeEventListener("keydown", shortcut)
  }, [])

  const groups = [
    { title: "Workspace", links: [...teacherLinks, { href: "/profile", label: "My profile", icon: UserRound }] },
    { title: "Administration", links: adminLinks.filter(link => canOpen(scope, link.href)) },
  ]
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>
      <button ref={trigger} aria-label="Find a page" aria-keyshortcuts="Control+k Meta+k"
        className="inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-xl border bg-muted/50 px-2 text-muted-foreground hover:text-foreground">
        <Search size={18}/><kbd className="hidden text-xs sm:inline">{modifier} K</kbd>
      </button>
    </DialogTrigger>
    <DialogContent className="w-[94vw] gap-0 overflow-hidden rounded-2xl p-0">
      <DialogTitle className="sr-only">Find a page</DialogTitle>
      <DialogDescription className="sr-only">Use arrow keys to navigate and Enter to open a page.</DialogDescription>
      <Command className="[&_input]:h-14 [&_input]:pr-9">
        <CommandInput placeholder="Find a page…"/>
        <CommandList className="max-h-[min(55dvh,420px)] p-2">
          <CommandEmpty>No matching pages</CommandEmpty>
          {groups.map(({title, links}) => links.length > 0 && <CommandGroup key={title} heading={title}>
            {links.map(({href, label, icon: Icon}) =>
              <CommandItem key={href} value={[title, label, href].join(" ")}
                className="cursor-pointer gap-3 rounded-lg p-3"
                onSelect={() => { setOpen(false); router.push(href) }}>
                <Icon className="text-primary"/>{label}<ArrowUpRight className="ml-auto opacity-50"/>
              </CommandItem>)}
          </CommandGroup>)}
        </CommandList>
      </Command>
    </DialogContent>
  </Dialog>
}
