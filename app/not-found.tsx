import Campus from "@/components/campus"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
      <Campus className="mb-8 w-64 rounded-3xl bg-[#292664]"/>
      <h1 className="text-4xl font-bold mb-2">404</h1>
      <h2 className="text-xl mb-4">Page Not Found</h2>
      <p className="text-muted-foreground mb-6">The page you are looking for does not exist or has been moved.</p>
      <Button asChild>
        <Link href="/">Go Home</Link>
      </Button>
    </div>
  )
}
