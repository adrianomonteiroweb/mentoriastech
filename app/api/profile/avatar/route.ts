import { NextResponse } from "next/server"
import { eq } from "drizzle-orm"
import { db, profiles } from "@/lib/db"
import { AuthError, requireRole } from "@/lib/utils/auth"
import { deleteFile, uploadAvatar } from "@/lib/utils/upload"
import type { Profile } from "@/lib/types/database"

// Foto de perfil dos mentores (exibida na home). Admin e mentor enviam a
// própria foto; o admin também pode trocar a de um mentor via ?profileId=.

async function resolveTargetProfile(request: Request, actor: Profile) {
  const requested = new URL(request.url).searchParams.get("profileId")
  if (!requested || requested === actor.id) return actor.id

  if (actor.role !== "admin") {
    throw new AuthError("Acesso nao autorizado", 403)
  }

  const [target] = await db
    .select({ id: profiles.id, role: profiles.role })
    .from(profiles)
    .where(eq(profiles.id, requested))
    .limit(1)

  if (!target || (target.role !== "admin" && target.role !== "mentor")) {
    throw new AuthError("Mentor nao encontrado", 404)
  }

  return target.id
}

async function currentAvatar(profileId: string) {
  const [row] = await db
    .select({ avatarUrl: profiles.avatarUrl })
    .from(profiles)
    .where(eq(profiles.id, profileId))
    .limit(1)
  return row?.avatarUrl ?? null
}

function errorResponse(error: unknown) {
  const status = (error as { status?: number }).status
  if (status && status < 500) {
    return NextResponse.json({ error: (error as Error).message }, { status })
  }
  console.error("[profile/avatar] Error:", error)
  return NextResponse.json({ error: "Erro interno" }, { status: 500 })
}

export async function POST(request: Request) {
  try {
    const actor = await requireRole("admin", "mentor")
    const profileId = await resolveTargetProfile(request, actor)

    const formData = await request.formData()
    const file = formData.get("file")
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Imagem nao enviada" }, { status: 400 })
    }

    const previous = await currentAvatar(profileId)
    const result = await uploadAvatar(file, profileId)

    await db
      .update(profiles)
      .set({ avatarUrl: result.url, updatedAt: new Date() })
      .where(eq(profiles.id, profileId))

    if (previous && previous !== result.url) {
      await deleteFile(previous)
    }

    return NextResponse.json({ data: { avatar_url: result.url } })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function DELETE(request: Request) {
  try {
    const actor = await requireRole("admin", "mentor")
    const profileId = await resolveTargetProfile(request, actor)

    const previous = await currentAvatar(profileId)

    await db
      .update(profiles)
      .set({ avatarUrl: null, updatedAt: new Date() })
      .where(eq(profiles.id, profileId))

    if (previous) await deleteFile(previous)

    return NextResponse.json({ data: { avatar_url: null } })
  } catch (error) {
    return errorResponse(error)
  }
}
