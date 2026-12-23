import { Toaster } from "@/components/ui/toaster"
import type React from "react"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { DarkModeWrapper } from "@/components/dark-mode-wrapper"
import { AuthProvider } from "@/lib/firebase/AuthContext"
import { Analytics } from "@vercel/analytics/next"
import { SpeedInsights } from "@vercel/speed-insights/next"
import { ApkDownloadPopup } from "@/components/apk-download-popup"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "TeacherHQ",
  icons: { icon: "/teacherhq.svg" },
  description: "Location-based attendance system for teachers",
  applicationName: "TeacherHQ"
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.className} min-h-screen bg-background text-foreground transition-colors duration-300`} suppressHydrationWarning>
        <ThemeProvider>
          <AuthProvider>
            <DarkModeWrapper>
              {children}
              <Toaster />
              <ApkDownloadPopup />
            </DarkModeWrapper>
          </AuthProvider>
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}

