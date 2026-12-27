export interface EventPlace {
  id: string
  name: string
  /** Onde encontrar o grupo dentro do lugar, como "Praça de alimentação". */
  meetingPoint: string | null
  address: string
  neighborhood: string
  mapUrl: string | null
}

export const PLACE_CITY = "Fortaleza, CE"
export const PLACE_PENDING = `Presencial em ${PLACE_CITY}, local a definir`

export function formatPlaceName(place: Pick<EventPlace, "name" | "meetingPoint">): string {
  return [place.name, place.meetingPoint].filter(Boolean).join(", ")
}

export function formatPlaceAddress(place: Pick<EventPlace, "address" | "neighborhood">): string {
  return `${place.address}, ${place.neighborhood}, ${PLACE_CITY}`
}

/** Nome, ponto de encontro e endereço, em uma linha. */
export function formatPlace(place: EventPlace): string {
  return `${formatPlaceName(place)}. ${formatPlaceAddress(place)}`
}

/** Sem link cadastrado, busca o lugar no Google Maps. */
export function getMapUrl(place: EventPlace): string {
  if (place.mapUrl) return place.mapUrl
  const query = place.name === place.address ? "" : `${place.name}, `
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query + formatPlaceAddress(place))}`
}
