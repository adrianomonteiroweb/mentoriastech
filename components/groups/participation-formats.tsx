import { MapPin, Video } from "lucide-react"

const FORMATS = [
  {
    icon: Video,
    title: "Online",
    description: "Pelo Google Meet, de qualquer lugar.",
  },
  {
    icon: MapPin,
    title: "Presencial",
    description: "Somente em Fortaleza, Ceará.",
  },
]

/** As duas formas de encontro. O presencial só acontece em Fortaleza. */
export function ParticipationFormats() {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {FORMATS.map(({ icon: Icon, title, description }) => (
        <li key={title} className="flex items-start gap-3 rounded-2xl border-2 border-input bg-card p-4">
          <Icon className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <h3 className="text-lg font-bold">{title}</h3>
            <p className="text-base text-muted-foreground">{description}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
