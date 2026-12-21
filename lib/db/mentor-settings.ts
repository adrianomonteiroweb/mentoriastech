import { eq } from "drizzle-orm"
import { db, mentorSettings, siteSettings } from "@/lib/db"
import { DEFAULT_NOTE_TAGS, type NoteTag } from "@/lib/follow-up/config"
import {
  MENTORSHIP_CHECKLIST_SETTING_KEY,
  normalizeMentorshipChecklistConfig,
  type MentorshipChecklistConfigItem,
} from "@/lib/mentorship-checklist"

export interface MentorSettingsData {
  noteTags: NoteTag[]
  checklist: MentorshipChecklistConfigItem[]
}

/**
 * Etiquetas e checklist do mentor. Sem configuração própria, o checklist vem do
 * global (definido pelo admin) e, na falta dele, do padrão do sistema.
 */
export async function getMentorSettings(mentorId: string): Promise<MentorSettingsData> {
  const [own] = await db
    .select()
    .from(mentorSettings)
    .where(eq(mentorSettings.mentorId, mentorId))
    .limit(1)

  let checklist = own?.checklist
  if (!checklist) {
    const [shared] = await db
      .select({ value: siteSettings.value })
      .from(siteSettings)
      .where(eq(siteSettings.key, MENTORSHIP_CHECKLIST_SETTING_KEY))
      .limit(1)
    // Lista global vazia é uma escolha do admin, não falta de configuração.
    checklist = normalizeMentorshipChecklistConfig(shared?.value, !Array.isArray(shared?.value))
  }

  return {
    noteTags: own?.noteTags?.length ? own.noteTags : DEFAULT_NOTE_TAGS,
    checklist,
  }
}

export async function saveMentorSettings(mentorId: string, data: Partial<MentorSettingsData>) {
  const values = { ...data, updatedAt: new Date() }
  await db
    .insert(mentorSettings)
    .values({ mentorId, ...values })
    .onConflictDoUpdate({ target: mentorSettings.mentorId, set: values })
}
