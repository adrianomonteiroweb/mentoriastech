import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { TopicIcon } from "@/components/booking/topic-icon";
import {
  findCatalogTopic,
  TRACK_LABELS,
  type TopicTrack,
} from "@/lib/booking/topic-catalog";
import type { PublicMentor } from "@/lib/db/public-mentors";

const TRACKS: TopicTrack[] = ["carreira", "tecnico"];

/** Temas gratuitos por frente de atuação. Cada card abre o wizard já no tema. */
export function TopicsSection({ mentors }: { mentors: PublicMentor[] }) {
  // O mesmo tema vem uma vez por mentor que o atende.
  const offered = Array.from(
    new Map(
      mentors.flatMap((mentor) => mentor.topics).map((topic) => [topic.id, topic]),
    ).values(),
  ).sort((a, b) => a.sort_order - b.sort_order);
  const tracks = TRACKS.map((track) => ({
    track,
    topics: offered.filter((topic) => topic.track === track),
  })).filter(({ topics }) => topics.length > 0);

  if (tracks.length === 0) return null;

  return (
    <section
      id="temas"
      aria-labelledby="temas-title"
      className="mx-auto w-full max-w-5xl scroll-mt-20 px-4 py-8 sm:px-6"
    >
      <h2 id="temas-title" className="text-2xl font-bold tracking-tight text-foreground">
        Sobre o que você quer conversar?
      </h2>
      <p className="mt-1 text-muted-foreground">
        Toque em um tema para agendar. Em dúvida?{" "}
        <a href="#booking" className="font-medium text-primary underline-offset-4 hover:underline">
          O Elo ajuda a escolher
        </a>
        .
      </p>

      <div className="mt-6 grid gap-8 sm:grid-cols-2 sm:gap-6">
        {tracks.map(({ track, topics }) => (
          <div key={track}>
            <h3 className="mb-1 text-sm font-semibold text-muted-foreground">
              {TRACK_LABELS[track].title}
            </h3>
            <ul className="divide-y divide-border">
              {topics.map((topic) => (
                <li key={topic.id}>
                  <Link
                    href={`/?tema=${findCatalogTopic(topic.name)?.slug ?? topic.id}#booking`}
                    className="group flex gap-3 rounded-lg py-4"
                  >
                    <TopicIcon name={topic.name} className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-snug text-foreground group-hover:text-primary">
                        {topic.name}
                      </span>
                      {topic.description && (
                        <span className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground sm:line-clamp-none">
                          {topic.description}
                        </span>
                      )}
                    </span>
                    <ChevronRight
                      className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
