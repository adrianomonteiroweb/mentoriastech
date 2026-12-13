import type { PublicMentor } from "@/lib/db/public-mentors";
import { MentorCard } from "./mentor-card";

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
