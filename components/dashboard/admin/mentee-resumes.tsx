"use client"

import { useEffect, useState } from "react"
import { Download } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

interface MenteeResume {
  id: string
  label: string
  is_default: boolean
  created_at: string | null
  download_url: string
}

/** Todos os currículos do mentorado, para download no diálogo de detalhes. */
export function MenteeResumes({
  menteeId,
  defaultResumeUrl,
}: {
  menteeId: string
  defaultResumeUrl: string | null
}) {
  // Enquanto a lista carrega (ou se falhar), mostra só o currículo padrão.
  const [resumes, setResumes] = useState<MenteeResume[]>(() =>
    defaultResumeUrl
      ? [
          {
            id: "current",
            label: "Currículo",
            is_default: true,
            created_at: null,
            download_url: defaultResumeUrl,
          },
        ]
      : [],
  )

  useEffect(() => {
    let active = true
    fetch(`/api/admin/mentees/${menteeId}/resumes`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.data) setResumes(json.data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [menteeId])

  return resumes.map((resume) => (
    <Button key={resume.id} variant="outline" className="justify-start" asChild>
      <a href={resume.download_url} target="_blank" rel="noopener noreferrer">
        <Download className="h-4 w-4 shrink-0" />
        <span className="truncate">{resume.label}</span>
        {resume.is_default && resumes.length > 1 && (
          <Badge variant="outline" className="text-[10px]">
            Padrão
          </Badge>
        )}
        {resume.created_at && (
          <span className="ml-auto shrink-0 text-xs text-muted-foreground">
            {new Date(resume.created_at).toLocaleDateString("pt-BR")}
          </span>
        )}
      </a>
    </Button>
  ))
}
