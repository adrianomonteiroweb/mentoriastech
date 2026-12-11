import Link from "next/link";
import { CalendarDays, Linkedin } from "lucide-react";
import type { PublicMentor } from "@/lib/db/public-mentors";
import { getFirstName, getInitials } from "@/lib/booking/mentor-display";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const MAX_TOPIC_CHIPS = 4;

async function loadMentors(): Promise<PublicMentor[]> {
  try {
    const { listPublicMentors } = await import("@/lib/db/public-mentors");
    return await listPublicMentors();
  } catch (error) {
    // Banco fora do ar não derruba a home: a seção simplesmente some.
    console.error("[mentors-section] Error:", error);
    return [];
  }
}

export async function MentorsSection() {
  const mentors = await loadMentors();
  if (mentors.length === 0) return null;

  return (
    <section
      id="mentores"
      aria-labelledby="mentores-title"
      className="mx-auto w-full max-w-3xl scroll-mt-20 px-4 py-6 sm:px-6"
    >
      <div className="mb-4 flex flex-col gap-1">
        <h2
          id="mentores-title"
          className="text-xl font-bold tracking-tight text-foreground"
        >
          Escolha seu mentor
        </h2>
        <p className="text-sm text-muted-foreground">
          Cada mentor atende temas diferentes. Escolha com quem quer conversar.
        </p>
      </div>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {mentors.map((mentor) => (
          <MentorCard key={mentor.id} mentor={mentor} />
        ))}
      </ul>
    </section>
  );
}

function MentorCard({ mentor }: { mentor: PublicMentor }) {
  const firstName = getFirstName(mentor.name);
  const chips = [
    ...mentor.topics.map((t) => ({ key: `t-${t.id}`, label: t.name, paid: false })),
    ...mentor.paid.map((p) => ({ key: `p-${p.id}`, label: p.title, paid: true })),
  ];
  const visibleChips = chips.slice(0, MAX_TOPIC_CHIPS);
  const hiddenCount = chips.length - visibleChips.length;

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40">
      <div className="flex items-center gap-3">
        <Avatar className="h-14 w-14 border border-border">
          {mentor.avatar_url && (
            <AvatarImage src={mentor.avatar_url} alt={`Foto de ${mentor.name}`} />
          )}
          <AvatarFallback className="bg-primary/15 text-base font-semibold text-primary">
            {getInitials(mentor.name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold text-card-foreground">
            {mentor.name}
          </h3>
          {mentor.linkedin_url && (
            <a
              href={mentor.linkedin_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
            >
              <Linkedin className="h-3.5 w-3.5" aria-hidden="true" />
              LinkedIn
            </a>
          )}
        </div>
      </div>

      {mentor.bio && (
        <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
          {mentor.bio}
        </p>
      )}

      {visibleChips.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={`Temas de ${firstName}`}>
          {visibleChips.map((chip) => (
            <li
              key={chip.key}
              className={
                chip.paid
                  ? "rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"
                  : "rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary"
              }
            >
              {chip.label}
            </li>
          ))}
          {hiddenCount > 0 && (
            <li className="rounded-full border border-border px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              +{hiddenCount}
            </li>
          )}
        </ul>
      )}

      <Link
        href={`/?mentor=${mentor.id}#booking`}
        className="mt-auto flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
      >
        <CalendarDays className="h-4 w-4" aria-hidden="true" />
        Agendar com {firstName}
      </Link>
    </li>
  );
}
