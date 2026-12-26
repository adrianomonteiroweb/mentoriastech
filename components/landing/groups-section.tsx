import Link from "next/link";
import { GroupCard } from "@/components/groups/group-card";
import type { PublicGroup } from "@/lib/groups/queries";

export function GroupsSection({ groups }: { groups: PublicGroup[] }) {
  if (groups.length === 0) return null;

  return (
    <section
      id="grupos"
      aria-labelledby="grupos-title"
      className="mx-auto w-full max-w-5xl scroll-mt-20 px-4 py-8 sm:px-6"
    >
      <h2 id="grupos-title" className="title-display text-3xl">
        Pratique conversação em grupo
      </h2>
      <p className="mt-2 text-lg text-muted-foreground">
        Encontros online ou presenciais em Fortaleza, com vagas limitadas.{" "}
        <Link
          href="/grupos"
          className="font-bold text-primary underline decoration-2 underline-offset-4"
        >
          Veja como funciona
        </Link>
        .
      </p>
      <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((group) => (
          <GroupCard key={group.id} group={group} />
        ))}
      </ul>
    </section>
  );
}
