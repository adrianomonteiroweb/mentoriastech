"use client"

import { useState } from "react"
import { Loader2, Paperclip, Plus, Trash2 } from "lucide-react"
import { TaskItemsPanel } from "@/components/dashboard/admin/booking-tasks-manager"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import type { FollowUpTask, TaskAssignee } from "@/lib/follow-up/types"
import { cn } from "@/lib/utils"
import { formatSessionDate, type FollowUp } from "./use-follow-up"

const ASSIGNEES: { value: TaskAssignee; label: string }[] = [
  { value: "mentee", label: "Para o mentorado" },
  { value: "mentor", label: "Para mim" },
]

interface TasksTabProps {
  bookingId: string
  tasks: FollowUpTask[]
  followUp: FollowUp
  onRemove: (task: FollowUpTask) => void
}

export function TasksTab({ bookingId, tasks, followUp, onRemove }: TasksTabProps) {
  const [title, setTitle] = useState("")
  const [assignee, setAssignee] = useState<TaskAssignee>("mentee")
  const [saving, setSaving] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const previous = tasks.filter((task) => task.bookingId !== bookingId)
  const current = tasks.filter((task) => task.bookingId === bookingId)

  async function add() {
    if (!title.trim() || saving) return
    setSaving(true)
    if (await followUp.addTask(title.trim(), assignee)) setTitle("")
    setSaving(false)
  }

  function renderTask(task: FollowUpTask) {
    const isPrevious = task.bookingId !== bookingId
    return (
      <li key={task.id} className="rounded-lg border border-border bg-card">
        <div className="flex items-center">
          <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-3 text-sm">
            <Checkbox
              checked={task.completed}
              className="h-5 w-5"
              onCheckedChange={() => void followUp.toggleTask(task)}
            />
            <span className="min-w-0">
              <span
                className={cn(
                  "block break-words",
                  task.completed ? "text-muted-foreground line-through" : "text-foreground",
                )}
              >
                {task.title}
              </span>
              <span className="text-xs text-muted-foreground">
                {task.assignee === "mentor" ? "Mentor" : "Mentorado"}
                {isPrevious && ` · ${formatSessionDate(task.sessionDate)}`}
              </span>
            </span>
          </label>
          <Button
            type="button"
            variant="ghost"
            className="h-11 min-w-11 shrink-0 gap-1 px-2 text-muted-foreground"
            aria-expanded={expandedId === task.id}
            aria-label={`Comentários e anexos de ${task.title}`}
            onClick={() => setExpandedId(expandedId === task.id ? null : task.id)}
          >
            <Paperclip className="h-4 w-4" />
            {task.items.length > 0 && task.items.length}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-11 w-11 shrink-0 text-muted-foreground hover:text-destructive"
            aria-label={`Remover ${task.title}`}
            onClick={() => onRemove(task)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
        {expandedId === task.id && (
          <TaskItemsPanel
            bookingId={task.bookingId}
            taskId={task.id}
            items={task.items}
            onRefresh={() => void followUp.reload()}
          />
        )}
      </li>
    )
  }

  return (
    <div className="grid gap-5">
      {previous.length > 0 && (
        <section className="grid gap-2">
          <h3 className="text-sm font-semibold text-foreground">Pendências de outras sessões</h3>
          <ul className="grid gap-2">{previous.map(renderTask)}</ul>
        </section>
      )}

      <section className="grid gap-2">
        <h3 className="text-sm font-semibold text-foreground">Esta sessão</h3>
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void add()
          }}
        >
          <div className="flex gap-2">
            <Input
              aria-label="Nova tarefa"
              placeholder="Nova tarefa"
              value={title}
              maxLength={500}
              onChange={(e) => setTitle(e.target.value)}
              className="h-11 text-base"
            />
            <Button type="submit" className="min-h-11" disabled={saving || !title.trim()}>
              {saving ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Plus className="mr-1 h-4 w-4" />
              )}
              Adicionar
            </Button>
          </div>
          <div
            role="radiogroup"
            aria-label="Quem faz"
            className="grid grid-cols-2 rounded-lg border border-border p-0.5"
          >
            {ASSIGNEES.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={assignee === option.value}
                onClick={() => setAssignee(option.value)}
                className={cn(
                  "min-h-11 rounded-md text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  assignee === option.value
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          {assignee === "mentor" && (
            <p className="text-xs text-muted-foreground">O mentorado não vê esta tarefa.</p>
          )}
        </form>
        {current.length > 0 && <ul className="grid gap-2">{current.map(renderTask)}</ul>}
      </section>
    </div>
  )
}
