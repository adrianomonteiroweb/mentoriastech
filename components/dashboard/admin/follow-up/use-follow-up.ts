"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import type { FollowUpNote } from "@/lib/follow-up/config"
import type { FollowUpData, FollowUpTask, TaskAssignee } from "@/lib/follow-up/types"
import type { MentorshipChecklistSnapshotItem } from "@/lib/types/database"

export type SaveStatus = "idle" | "saving" | "saved" | "error"

async function requestJson(url: string, init?: { method: string; body?: unknown }) {
  const res = await fetch(url, {
    method: init?.method,
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error || "Não foi possível salvar. Tente de novo.")
  return json.data
}

/** Dados do Acompanhamento. Cada ação salva na hora e devolve se deu certo. */
export function useFollowUp(bookingId: string) {
  const baseUrl = `/api/admin/bookings/${bookingId}`
  const [data, setData] = useState<FollowUpData | null>(null)
  const [loadError, setLoadError] = useState("")
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle")
  const inFlight = useRef(0)
  // O checklist é salvo inteiro: em fila, para a última versão sempre vencer.
  const checklistQueue = useRef<Promise<unknown>>(Promise.resolve())

  const load = useCallback(async () => {
    setLoadError("")
    try {
      setData(await requestJson(`${baseUrl}/follow-up`))
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Erro ao carregar")
    }
  }, [baseUrl])

  useEffect(() => {
    void load()
  }, [load])

  async function save(action: () => Promise<void>): Promise<boolean> {
    inFlight.current += 1
    setSaveStatus("saving")
    try {
      await action()
      inFlight.current -= 1
      if (inFlight.current === 0) setSaveStatus("saved")
      return true
    } catch (error) {
      inFlight.current -= 1
      setSaveStatus("error")
      toast.error(
        error instanceof Error ? error.message : "Não foi possível salvar. Tente de novo.",
      )
      return false
    }
  }

  function patch(update: (current: FollowUpData) => Partial<FollowUpData>) {
    setData((current) => (current ? { ...current, ...update(current) } : current))
  }

  function patchTask(id: string, changes: Partial<FollowUpTask>) {
    patch(({ tasks }) => ({
      tasks: tasks.map((task) => (task.id === id ? { ...task, ...changes } : task)),
    }))
  }

  return {
    data,
    loadError,
    saveStatus,
    reload: load,

    addNote: (input: { content: string; tagId: string; isPrivate: boolean }) =>
      save(async () => {
        const note: FollowUpNote = await requestJson(`${baseUrl}/notes`, {
          method: "POST",
          body: { content: input.content, tag_id: input.tagId, is_private: input.isPrivate },
        })
        patch(({ notes }) => ({ notes: [...notes, note] }))
      }),

    updateNote: (id: string, input: { content: string; isPrivate: boolean }) =>
      save(async () => {
        const note: FollowUpNote = await requestJson(`${baseUrl}/notes/${id}`, {
          method: "PUT",
          body: { content: input.content, is_private: input.isPrivate },
        })
        patch(({ notes }) => ({ notes: notes.map((item) => (item.id === id ? note : item)) }))
      }),

    noteUrl: (id: string) => `${baseUrl}/notes/${id}`,

    saveChecklist: (checklist: MentorshipChecklistSnapshotItem[]) => {
      patch(() => ({ checklist }))
      return save(() => {
        const request = checklistQueue.current.then(() =>
          requestJson(baseUrl, { method: "PUT", body: { mentorship_checklist: checklist } }),
        )
        checklistQueue.current = request.catch(() => {})
        return request.then(() => {})
      })
    },

    addTask: (title: string, assignee: TaskAssignee) =>
      save(async () => {
        const task = await requestJson(`${baseUrl}/tasks`, {
          method: "POST",
          body: { title, assignee },
        })
        patch(({ tasks, booking }) => ({
          tasks: [
            ...tasks,
            {
              id: task.id,
              bookingId,
              title: task.title,
              completed: false,
              assignee,
              sessionDate: booking.session_date,
              items: [],
            },
          ],
        }))
      }),

    toggleTask: async (task: FollowUpTask) => {
      const completed = !task.completed
      patchTask(task.id, { completed })
      const saved = await save(async () => {
        await requestJson(taskUrl(task), { method: "PUT", body: { completed } })
      })
      if (!saved) patchTask(task.id, { completed: task.completed })
    },

    /** Dados do mentorado (perfil e origem), sem mudar status nem horário. */
    saveBooking: (body: Record<string, unknown>) =>
      save(async () => {
        await requestJson(baseUrl, { method: "PUT", body })
      }),

    complete: () =>
      save(async () => {
        await checklistQueue.current
        await requestJson(baseUrl, {
          method: "PUT",
          body: { status: "completed", mentorship_checklist: data?.checklist ?? [] },
        })
      }),
  }
}

export type FollowUp = ReturnType<typeof useFollowUp>

export function taskUrl(task: Pick<FollowUpTask, "id" | "bookingId">) {
  return `/api/admin/bookings/${task.bookingId}/tasks/${task.id}`
}

export function formatSessionDate(date: string | null) {
  return date ? date.split("-").reverse().join("/") : "Sem data"
}
