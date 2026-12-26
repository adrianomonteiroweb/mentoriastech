import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { GroupAvailabilityBadge } from "@/components/groups/group-availability"
import { GROUP_LANGUAGES } from "@/lib/groups/options"
import type { PublicGroup } from "@/lib/groups/queries"

export function GroupCard({ group }: { group: PublicGroup }) {
  return (
    <li className="surface-card flex flex-col items-start gap-3 p-5 sm:p-6">
      {group.language && (
        <p lang={group.language} aria-hidden="true" className="title-display text-2xl text-primary">
          {GROUP_LANGUAGES[group.language].greeting}
        </p>
      )}
      <h3 className="text-xl font-bold leading-snug">{group.name}</h3>
      <GroupAvailabilityBadge availability={group.availability} />
      <p className="line-clamp-3 text-base leading-relaxed text-muted-foreground">
        {group.description}
      </p>
      <Link
        href={`/grupos/${group.slug}`}
        className="mt-auto inline-flex min-h-11 items-center gap-1.5 font-bold text-primary underline decoration-2 underline-offset-4"
      >
        Conhecer o grupo
        <span className="sr-only">: {group.name}</span>
        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </Link>
    </li>
  )
}
