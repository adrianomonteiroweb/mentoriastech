import { listActivePlaces } from "@/lib/groups/places"
import { publicRead, toApiPlace } from "@/lib/groups/public-api"

export const dynamic = "force-dynamic"

/** Locais que um evento presencial pode usar. O cadastro é só pelo painel. */
export const GET = publicRead(async () => (await listActivePlaces()).map(toApiPlace))
