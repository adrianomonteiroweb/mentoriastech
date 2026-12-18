import type { PublicMentor } from "@/lib/db/public-mentors";
import { MentorCard } from "./mentor-card";

export function MentorsSection({ mentors }: { mentors: PublicMentor[] }) {
  if (mentors.length === 0) return null;

  return (
    <section
      id="mentores"
      aria-labelledby="mentores-title"
      className="mx-auto w-full max-w-5xl scroll-mt-20 px-4 py-8 sm:px-6"
    >
      <h2 id="mentores-title" className="text-2xl font-bold tracking-tight text-foreground">
        Quem vai conversar com você
      </h2>
      <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {mentors.map((mentor) => (
          <MentorCard key={mentor.id} mentor={mentor} />
        ))}
      </ul>
    </section>
  );
}
