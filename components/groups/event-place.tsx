import { ExternalLink } from "lucide-react"
import {
  formatPlaceAddress, formatPlaceName, getMapUrl, PLACE_PENDING, type EventPlace,
} from "@/lib/groups/place-format"

/** Onde é o encontro presencial. Público: vale para visitante e membro. */
export function EventPlaceDetails({ place }: { place: EventPlace | null }) {
  if (!place) return <span>{PLACE_PENDING}</span>
  return (
    <span className="min-w-0">
      <span className="font-semibold">{formatPlaceName(place)}</span>
      <span className="block break-words text-muted-foreground">{formatPlaceAddress(place)}</span>
      <a
        href={getMapUrl(place)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-1.5 font-bold text-primary underline decoration-2 underline-offset-4"
      >
        Ver no mapa
        <span className="sr-only">: {place.name}, abre em nova aba</span>
        <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
      </a>
    </span>
  )
}
