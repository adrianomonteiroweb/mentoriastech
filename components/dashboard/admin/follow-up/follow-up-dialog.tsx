"use client"

import { useEffect, useState } from "react"
import { AlertTriangle, Check, ChevronDown, Loader2, Video } from "lucide-react"
import { BookingPreparation } from "@/components/dashboard/admin/booking-preparation"
import { UndoBar } from "@/components/dashboard/admin/undo-bar"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useUndoableDelete } from "@/hooks/use-undoable-delete"
import type { BookingStatus } from "@/lib/types/database"
import { ChecklistTab } from "./checklist-tab"
import { MaterialsTab } from "./materials-tab"
import { MenteeProfileFields } from "./mentee-profile-fields"
import { NotesTab } from "./notes-tab"
import { TasksTab } from "./tasks-tab"
import { formatSessionDate, taskUrl, useFollowUp, type SaveStatus } from "./use-follow-up"

const COMPLETABLE: BookingStatus[] = ["confirmed", "paid", "scheduled"]
const TAB_CLASS =
  "min-h-11 flex-1 rounded-none border-b-2 border-transparent px-1 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"

interface FollowUpDialogProps {
  /** Mentoria aberta, ou null com o dialog fechado */
  bookingId: string | null
  onClose: () => void
  onCompleted?: () => void
}

export function FollowUpDialog({ bookingId, onClose, onCompleted }: FollowUpDialogProps) {
  return (
    <Dialog open={Boolean(bookingId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        // Não abre o teclado do celular sozinho.
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="flex h-dvh max-w-none flex-col gap-0 p-0 sm:h-[85vh] sm:max-w-2xl"
      >
        {bookingId && (
          <FollowUpContent key={bookingId} bookingId={bookingId} onCompleted={onCompleted} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function countLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  return (
    <span role="status" className="flex items-center gap-1.5 text-sm text-muted-foreground">
      {status === "saving" && (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Salvando...
        </>
      )}
      {status === "saved" && (
        <>
          <Check className="h-4 w-4 text-primary" aria-hidden="true" /> Salvo
        </>
      )}
      {status === "error" && (
        <span className="flex items-center gap-1.5 text-destructive">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Não salvou
        </span>
      )}
    </span>
  )
}

function FollowUpContent({
  bookingId,
  onCompleted,
}: {
  bookingId: string
  onCompleted?: () => void
}) {
  const followUp = useFollowUp(bookingId)
  const { data, loadError, saveStatus } = followUp
  const { undo, isRemoved, removeLater, offerUndo } = useUndoableDelete()
  const [confirming, setConfirming] = useState(false)
  const [completing, setCompleting] = useState(false)

  // Texto ainda não registrado sobrevive a fechar a tela sem querer.
  const draftKey = `follow-up-draft:${bookingId}`
  const [draft, setDraft] = useState("")
  useEffect(() => {
    setDraft(localStorage.getItem(draftKey) ?? "")
  }, [draftKey])
  function changeDraft(value: string) {
    setDraft(value)
    if (value) localStorage.setItem(draftKey, value)
    else localStorage.removeItem(draftKey)
  }

  if (!data) {
    return (
      <>
        <DialogTitle className="p-4 pr-14">Acompanhamento</DialogTitle>
        <DialogDescription className="sr-only">Registros da mentoria</DialogDescription>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm">
          {loadError ? (
            <>
              <p role="alert" className="text-destructive">
                {loadError}
              </p>
              <Button variant="outline" className="min-h-11" onClick={() => void followUp.reload()}>
                Tentar de novo
              </Button>
            </>
          ) : (
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Carregando" />
          )}
        </div>
      </>
    )
  }

  const { booking } = data
  const menteeName = booking.profiles?.full_name || booking.guest_name || "Mentorado"
  const notes = data.notes.filter((note) => !isRemoved(note.id))
  const tasks = data.tasks.filter((task) => !isRemoved(task.id))
  const sessionTasks = tasks.filter((task) => task.bookingId === bookingId)
  const pendingTasks = tasks.filter((task) => !task.completed).length
  const checked = data.checklist.filter((item) => item.checked).length

  async function complete() {
    setCompleting(true)
    const done = await followUp.complete()
    setCompleting(false)
    if (done) onCompleted?.()
  }

  return (
    <>
      <header className="flex items-start gap-2 border-b border-border py-3 pl-4 pr-14">
        <div className="min-w-0 flex-1">
          <DialogTitle className="truncate text-base">{menteeName}</DialogTitle>
          <DialogDescription className="truncate">
            {[
              booking.mentoring_topics?.name,
              formatSessionDate(booking.session_date),
              booking.start_time?.slice(0, 5),
            ]
              .filter(Boolean)
              .join(" · ")}
          </DialogDescription>
        </div>
        {booking.google_meet_url && (
          <Button variant="outline" className="min-h-11 shrink-0" asChild>
            <a href={booking.google_meet_url} target="_blank" rel="noopener noreferrer">
              <Video className="mr-1 h-4 w-4" aria-hidden="true" />
              Meet
            </a>
          </Button>
        )}
      </header>

      <Tabs defaultValue="historico" className="flex min-h-0 flex-1 flex-col">
        <TabsList className="h-auto w-full shrink-0 rounded-none border-b border-border bg-transparent p-0">
          <TabsTrigger value="historico" className={TAB_CLASS}>
            Histórico
          </TabsTrigger>
          <TabsTrigger value="checklist" className={TAB_CLASS}>
            Checklist {data.checklist.length > 0 && `${checked}/${data.checklist.length}`}
          </TabsTrigger>
          <TabsTrigger value="tarefas" className={TAB_CLASS}>
            Tarefas {pendingTasks > 0 && pendingTasks}
          </TabsTrigger>
          <TabsTrigger value="materiais" className={TAB_CLASS}>
            Materiais
          </TabsTrigger>
        </TabsList>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
          <Collapsible className="mb-4 rounded-lg border border-border">
            <CollapsibleTrigger className="group flex min-h-11 w-full items-center justify-between px-3 text-sm font-medium">
              Preparação
              <ChevronDown
                className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180"
                aria-hidden="true"
              />
            </CollapsibleTrigger>
            <CollapsibleContent className="grid gap-4 border-t border-border p-3">
              <BookingPreparation booking={booking} embedded />
              {booking.mentee_id && (
                <MenteeProfileFields booking={booking} onSave={followUp.saveBooking} />
              )}
            </CollapsibleContent>
          </Collapsible>

          <TabsContent value="historico" className="mt-0">
            <NotesTab
              data={data}
              notes={notes}
              followUp={followUp}
              draft={draft}
              onDraftChange={changeDraft}
              onRemove={(note) =>
                removeLater({
                  id: note.id,
                  label: "Registro removido",
                  url: followUp.noteUrl(note.id),
                })
              }
            />
          </TabsContent>
          <TabsContent value="checklist" className="mt-0">
            <ChecklistTab
              checklist={data.checklist}
              onSave={followUp.saveChecklist}
              onRemoved={offerUndo}
            />
          </TabsContent>
          <TabsContent value="tarefas" className="mt-0">
            <TasksTab
              bookingId={bookingId}
              tasks={tasks}
              followUp={followUp}
              onRemove={(task) =>
                removeLater({ id: task.id, label: "Tarefa removida", url: taskUrl(task) })
              }
            />
          </TabsContent>
          {/* Continua montada: trocar de aba não pode interromper uma gravação. */}
          <TabsContent
            value="materiais"
            forceMount
            className="mt-0 data-[state=inactive]:hidden"
          >
            <MaterialsTab data={data} />
          </TabsContent>
        </div>
      </Tabs>

      <footer className="grid gap-2 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {undo && <UndoBar undo={undo} />}
        <div className="flex min-h-11 items-center justify-between gap-3">
          <SaveIndicator status={saveStatus} />
          {booking.status === "completed" && (
            <span className="text-sm text-muted-foreground">Mentoria concluída</span>
          )}
          {COMPLETABLE.includes(booking.status) && (
            <Button className="min-h-11" onClick={() => setConfirming(true)}>
              Concluir mentoria
            </Button>
          )}
        </div>
      </footer>

      <AlertDialog open={confirming} onOpenChange={(open) => !completing && setConfirming(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Concluir a mentoria com {menteeName}?</AlertDialogTitle>
            <AlertDialogDescription>
              {countLabel(notes.length, "registro", "registros")} e{" "}
              {countLabel(sessionTasks.length, "tarefa", "tarefas")} nesta sessão. O mentorado recebe
              um e-mail e passa a ver os registros que não são privados. Você ainda pode editar
              depois.
            </AlertDialogDescription>
            {draft.trim() && (
              <p className="text-sm font-medium text-destructive">
                Há um texto no Histórico que ainda não foi registrado.
              </p>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11" disabled={completing}>
              Voltar
            </AlertDialogCancel>
            <AlertDialogAction
              className="min-h-11"
              disabled={completing}
              onClick={(e) => {
                e.preventDefault()
                void complete()
              }}
            >
              {completing && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Concluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
