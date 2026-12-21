"use client"

import type { BookingStepKey, UnifiedBookingState } from "@/lib/types/booking"

const DB_NAME = "mentoriastech"
const STORE = "booking-draft"
const KEY = "current"
/** Mesmo prazo do token do rascunho (lib/auth/booking-draft-token.ts). */
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

export interface MaterialsState {
  /** PDF escolhido neste aparelho */
  file: File | null
  /** O arquivo acima já está no servidor */
  fileUploaded: boolean
  resumeId: string | null
  resumeName: string
  linkedin: string
  github: string
  portfolio: string
}

export const EMPTY_MATERIALS: MaterialsState = {
  file: null,
  fileUploaded: false,
  resumeId: null,
  resumeName: "",
  linkedin: "",
  github: "",
  portfolio: "",
}

export interface LocalBookingDraft {
  state: UnifiedBookingState
  stepKey: BookingStepKey
  materials: MaterialsState
  token: string | null
  holdUntil: string | null
  savedAt: number
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/**
 * Executa uma operação no IndexedDB. Sem suporte (ex.: navegação privada), devolve
 * undefined: perder a retomada local nunca impede a solicitação.
 */
async function run<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | undefined> {
  if (typeof indexedDB === "undefined") return undefined
  try {
    const database = await openDb()
    try {
      return await new Promise<T>((resolve, reject) => {
        const transaction = database.transaction(STORE, mode)
        const request = operation(transaction.objectStore(STORE))
        transaction.oncomplete = () => resolve(request.result)
        transaction.onerror = () => reject(transaction.error)
        transaction.onabort = () => reject(transaction.error)
      })
    } finally {
      database.close()
    }
  } catch (error) {
    console.warn("[booking] Rascunho local indisponível:", error)
    return undefined
  }
}

export async function loadLocalBookingDraft(): Promise<LocalBookingDraft | null> {
  const draft = (await run("readonly", (store) => store.get(KEY))) as LocalBookingDraft | undefined
  if (!draft) return null
  if (Date.now() - draft.savedAt > MAX_AGE_MS) {
    await clearLocalBookingDraft()
    return null
  }
  return draft
}

export async function saveLocalBookingDraft(draft: Omit<LocalBookingDraft, "savedAt">) {
  await run("readwrite", (store) => store.put({ ...draft, savedAt: Date.now() }, KEY))
}

export async function clearLocalBookingDraft() {
  await run("readwrite", (store) => store.delete(KEY))
}
