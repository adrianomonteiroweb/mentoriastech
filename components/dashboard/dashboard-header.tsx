"use client"

import { SidebarTrigger } from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import { ReadingControls } from "@/components/theme-toggle"
import { DashboardNotifications } from "@/components/dashboard/dashboard-notifications"

interface DashboardHeaderProps {
  title: string
  description?: string
  children?: React.ReactNode
}

export function DashboardHeader({
  title,
  description,
  children,
}: DashboardHeaderProps) {
  return (
    <header className="flex min-h-16 shrink-0 items-center gap-2 border-b-2 border-border bg-card px-4 py-2">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 h-4" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold leading-tight">{title}</h1>
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DashboardNotifications />
          {children}
          <ReadingControls />
        </div>
      </div>
    </header>
  )
}
