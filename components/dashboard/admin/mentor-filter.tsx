"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"

interface Mentor {
  id: string
  name: string
  email: string
}

interface MentorFilterContextValue {
  mentorId: string | null
  buildUrl: (base: string) => string
}

const MentorFilterContext = createContext<MentorFilterContextValue>({
  mentorId: null,
  buildUrl: (base) => base,
})

export function useMentorFilter() {
  return useContext(MentorFilterContext)
}

export function MentorFilterProvider({
  children,
  enabled = true,
}: {
  children: ReactNode
  /** Apenas o admin escolhe mentor; mentores sempre veem os próprios dados. */
  enabled?: boolean
}) {
  const [mentors, setMentors] = useState<Mentor[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) return
    fetch("/api/admin/mentors")
      .then((r) => r.json())
      .then((json) => setMentors(json.data || []))
      .catch(console.error)
  }, [enabled])

  function buildUrl(base: string) {
    if (!enabled || !selectedId) return base
    const separator = base.includes("?") ? "&" : "?"
    return `${base}${separator}mentorId=${selectedId}`
  }

  return (
    <MentorFilterContext.Provider value={{ mentorId: enabled ? selectedId : null, buildUrl }}>
      {enabled && mentors.length > 1 && (
        <div className="flex items-center gap-2 px-4 pt-4 md:px-6 md:pt-6">
          <span className="text-sm text-muted-foreground">Mentor:</span>
          <Select
            value={selectedId || "all"}
            onValueChange={(v) => setSelectedId(v === "all" ? null : v)}
          >
            <SelectTrigger className="w-[220px]">
              <SelectValue placeholder="Todos os mentores" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os mentores</SelectItem>
              {mentors.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name || m.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {children}
    </MentorFilterContext.Provider>
  )
}
