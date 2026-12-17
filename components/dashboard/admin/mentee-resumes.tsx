"use client"

import { useEffect, useState } from "react"
import { Download } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

interface MenteeResume {
  id: string
  /** Id em opportunity_resumes; o padrão do perfil pode não ter. */
  resume_id: string | null
  label: string
  is_default: boolean
  created_at: string | null
  download_url: string
}

interface MenteeResumesProps {
  menteeId: string
  defaultResumeUrl: string | null
  /** Currículo enviado com a mentoria aberta: aparece primeiro e identificado. */
  bookingResumeId?: string | null
  emptyMessage?: string
}

function initialResumes({ menteeId, defaultResumeUrl, bookingResumeId }: MenteeResumesProps) {
  const url = bookingResumeId
    ? `/api/admin/mentees/${menteeId}/resume?resumeId=${bookingResumeId}`
    : defaultResumeUrl
  if (!url) return []
  return [
    {
      id: "current",
      resume_id: bookingResumeId ?? null,
      label: "Currículo",
      is_default: !bookingResumeId,
      created_at: null,
      download_url: url,
    },
  ]
}

/** Todos os currículos do mentorado e o PDF do LinkedIn, para download. */
export function MenteeResumes(props: MenteeResumesProps) {
  const { menteeId, bookingResumeId, emptyMessage } = props
  // Enquanto a lista carrega (ou se falhar), mostra só o currículo já conhecido.
  const [resumes, setResumes] = useState<MenteeResume[]>(() => initialResumes(props))
  const [linkedinPdfUrl, setLinkedinPdfUrl] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let active = true
    fetch(`/api/admin/mentees/${menteeId}/resumes`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.data) return
        setResumes(json.data)
        setLinkedinPdfUrl(json.linkedin_pdf_url ?? null)
        setLoaded(true)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [menteeId])

  const isFromBooking = (resume: MenteeResume) =>
    Boolean(bookingResumeId) && resume.resume_id === bookingResumeId
  const sorted = [...resumes].sort((a, b) => Number(isFromBooking(b)) - Number(isFromBooking(a)))

  return (
    <>
      {sorted.map((resume) => (
        <Button key={resume.id} variant="outline" className="justify-start" asChild>
          <a href={resume.download_url} target="_blank" rel="noopener noreferrer">
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{resume.label}</span>
            {isFromBooking(resume) ? (
              <Badge variant="outline" className="text-[10px]">
                Desta mentoria
              </Badge>
            ) : (
              resume.is_default &&
              resumes.length > 1 && (
                <Badge variant="outline" className="text-[10px]">
                  Padrão
                </Badge>
              )
            )}
            {resume.created_at && (
              <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                {new Date(resume.created_at).toLocaleDateString("pt-BR")}
              </span>
            )}
          </a>
        </Button>
      ))}
      {linkedinPdfUrl && (
        <Button variant="outline" className="justify-start" asChild>
          <a href={linkedinPdfUrl} target="_blank" rel="noopener noreferrer">
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            PDF do LinkedIn
          </a>
        </Button>
      )}
      {emptyMessage && loaded && resumes.length === 0 && (
        <p className="text-xs text-muted-foreground">{emptyMessage}</p>
      )}
    </>
  )
}
