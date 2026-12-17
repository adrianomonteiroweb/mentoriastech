"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, Instagram, Linkedin } from "lucide-react";
import type { PublicMentor } from "@/lib/db/public-mentors";
import { getFirstName, getInitials } from "@/lib/booking/mentor-display";
import {
  formatDaysList,
  formatNextDate,
} from "@/lib/booking/mentor-schedule";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

function TopicChips({
  topics,
  paid,
}: {
  topics: PublicMentor["topics"];
  paid: PublicMentor["paid"];
}) {
  const chips = [
    ...topics.map((t) => ({ key: `t-${t.id}`, label: t.name, isPaid: false })),
    ...paid.map((p) => ({ key: `p-${p.id}`, label: p.title, isPaid: true })),
  ];

  return (
    <ul className="flex flex-wrap gap-1.5">
      {chips.map((chip) => (
        <li
          key={chip.key}
          className={
            chip.isPaid
              ? "rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"
              : "rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary"
          }
        >
          {chip.label}
        </li>
      ))}
    </ul>
  );
}

function NextDateBadge({
  date,
  variant = "card",
}: {
  date: string;
  variant?: "card" | "sheet";
}) {
  if (variant === "sheet") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400">
        <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {formatNextDate(date, "long")}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-foreground">
      <CalendarDays className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <span>
        <span className="text-muted-foreground">Data mais próxima: </span>
        <span className="font-semibold">{formatNextDate(date, "short")}</span>
      </span>
    </span>
  );
}

export function MentorCard({ mentor }: { mentor: PublicMentor }) {
  const [open, setOpen] = useState(false);
  const firstName = getFirstName(mentor.name);

  return (
    <>
      <li className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-3">
          <Avatar className="h-14 w-14 shrink-0">
            {mentor.avatar_url && (
              <AvatarImage
                src={mentor.avatar_url}
                alt={`Foto de ${mentor.name}`}
              />
            )}
            <AvatarFallback className="bg-primary/15 font-semibold text-primary">
              {getInitials(mentor.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold leading-snug text-card-foreground">
              {mentor.name}
            </h3>
            {mentor.availableDays.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {formatDaysList(mentor.availableDays, "long")}
              </p>
            )}
          </div>
          <div className="-mr-2 flex shrink-0">
            {mentor.linkedin_url && (
              <a
                href={mentor.linkedin_url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`LinkedIn de ${mentor.name}`}
                className="flex h-11 w-9 items-center justify-center text-muted-foreground hover:text-primary"
              >
                <Linkedin className="h-4 w-4" aria-hidden="true" />
              </a>
            )}
            {mentor.instagram_url && (
              <a
                href={mentor.instagram_url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Instagram de ${mentor.name}`}
                className="flex h-11 w-9 items-center justify-center text-muted-foreground hover:text-primary"
              >
                <Instagram className="h-4 w-4" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        {mentor.bio && (
          <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
            {mentor.bio}
          </p>
        )}

        {mentor.nextAvailableDate && (
          <NextDateBadge date={mentor.nextAvailableDate} />
        )}

        <div className="mt-auto flex gap-2">
          <Link
            href={`/?mentor=${mentor.id}#booking`}
            aria-label={`Agendar mentoria com ${mentor.name}`}
            className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-primary/10 px-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-primary/20"
          >
            Agendar
          </Link>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`Ver detalhes de ${mentor.name}`}
            className="flex min-h-11 flex-1 items-center justify-center rounded-xl px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            Ver detalhes
          </button>
        </div>
      </li>

      {/* Sheet de detalhes */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[85dvh] overflow-y-auto rounded-t-2xl px-5 pb-safe sm:max-w-md sm:rounded-2xl sm:pb-6"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Detalhes de {mentor.name}</SheetTitle>
          </SheetHeader>

          {/* Alça de arrasto (visual) */}
          <div
            className="mx-auto mb-4 mt-2 h-1 w-10 rounded-full bg-border sm:hidden"
            aria-hidden="true"
          />

          {/* Cabeçalho do sheet */}
          <div className="mb-5 flex items-start gap-4">
            <Avatar className="h-16 w-16 shrink-0 border border-border">
              {mentor.avatar_url && (
                <AvatarImage
                  src={mentor.avatar_url}
                  alt={`Foto de ${mentor.name}`}
                />
              )}
              <AvatarFallback className="bg-primary/15 text-lg font-semibold text-primary">
                {getInitials(mentor.name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 pt-1">
              <p className="text-lg font-bold text-foreground">{mentor.name}</p>
              <div className="flex items-center gap-3">
                {mentor.linkedin_url && (
                  <a
                    href={mentor.linkedin_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
                  >
                    <Linkedin className="h-3.5 w-3.5" aria-hidden="true" />
                    LinkedIn
                  </a>
                )}
                {mentor.instagram_url && (
                  <a
                    href={mentor.instagram_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-pink-500"
                  >
                    <Instagram className="h-3.5 w-3.5" aria-hidden="true" />
                    Instagram
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Dias e próxima data */}
          {(mentor.availableDays.length > 0 || mentor.nextAvailableDate) && (
            <div className="mb-4 space-y-2 rounded-xl border border-border bg-muted/40 p-3">
              {mentor.availableDays.length > 0 && (
                <div className="flex items-start gap-2 text-sm">
                  <span className="shrink-0 font-medium text-foreground">
                    Dias:
                  </span>
                  <span className="text-muted-foreground">
                    {formatDaysList(mentor.availableDays, "long")}
                  </span>
                </div>
              )}
              {mentor.nextAvailableDate && (
                <div className="flex items-center gap-2 text-sm">
                  <span className="shrink-0 font-medium text-foreground">
                    Próxima disponível:
                  </span>
                  <NextDateBadge
                    date={mentor.nextAvailableDate}
                    variant="sheet"
                  />
                </div>
              )}
            </div>
          )}

          {/* Bio completa */}
          {mentor.bio && (
            <div className="mb-4">
              <p className="text-sm font-medium text-foreground mb-1">Sobre</p>
              <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-line">
                {mentor.bio}
              </p>
            </div>
          )}

          {/* Todos os temas */}
          {(mentor.topics.length > 0 || mentor.paid.length > 0) && (
            <div className="mb-5">
              <p className="mb-2 text-sm font-medium text-foreground">
                Temas de mentoria
              </p>
              <TopicChips topics={mentor.topics} paid={mentor.paid} />
            </div>
          )}

          {/* CTA */}
          <Link
            href={`/?mentor=${mentor.id}#booking`}
            onClick={() => setOpen(false)}
            aria-label={`Agendar mentoria com ${mentor.name}`}
            className="flex w-full min-h-11 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            Agendar com {firstName}
          </Link>
        </SheetContent>
      </Sheet>
    </>
  );
}
