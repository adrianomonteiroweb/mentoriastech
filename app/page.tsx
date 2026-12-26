import { Suspense } from "react";
import { MentorshipRequestTabs } from "@/components/booking/mentorship-request-tabs";
import { FormacaoDevBanner } from "@/components/formacao/formacao-dev-banner";
import { HeroSection } from "@/components/hero-section";
import { FaqSection } from "@/components/landing/faq-section";
import { GroupsSection } from "@/components/landing/groups-section";
import { ProductsSection } from "@/components/landing/products-section";
import { TopicsSection } from "@/components/landing/topics-section";
import { MentorsSection } from "@/components/mentors/mentors-section";
import { PageViewTracker } from "@/components/page-view-tracker";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThumbDock } from "@/components/thumb-dock";
import { Skeleton } from "@/components/ui/skeleton";
import type { PublicMentor } from "@/lib/db/public-mentors";
import type { PublicGroup } from "@/lib/groups/queries";
import { isFormacaoPreviewEnabled } from "@/lib/formacao/preview";

// Mentores, temas e grupos vêm do banco; revalida a cada 5 minutos.
export const revalidate = 300;

async function loadMentors(): Promise<PublicMentor[]> {
  try {
    const { listPublicMentors } = await import("@/lib/db/public-mentors");
    return await listPublicMentors();
  } catch (error) {
    // Banco fora do ar não derruba a home: temas e mentores simplesmente somem.
    console.error("[home] Falha ao carregar mentores:", error);
    return [];
  }
}

async function loadGroups(): Promise<PublicGroup[]> {
  try {
    const { listPublicGroups } = await import("@/lib/groups/queries");
    return await listPublicGroups();
  } catch (error) {
    console.error("[home] Falha ao carregar grupos:", error);
    return [];
  }
}

function BookingSkeleton() {
  return (
    <div className="flex flex-col gap-3" role="status" aria-label="Carregando agendamento">
      <Skeleton className="h-1.5 w-full" />
      <Skeleton className="mb-2 mt-4 h-7 w-3/4" />
      <Skeleton className="h-20 w-full rounded-2xl" />
      <Skeleton className="h-20 w-full rounded-2xl" />
      <Skeleton className="h-20 w-full rounded-2xl" />
    </div>
  );
}

export default async function Page() {
  const [mentors, groups] = await Promise.all([loadMentors(), loadGroups()]);

  return (
    <>
      <PageViewTracker path="/" />
      <SiteHeader />

      <main id="conteudo" tabIndex={-1} className="pb-6">
        {isFormacaoPreviewEnabled() && <FormacaoDevBanner />}

        <HeroSection />

        <TopicsSection mentors={mentors} />

        <section
          id="booking"
          aria-labelledby="booking-title"
          className="mx-auto w-full max-w-5xl scroll-mt-20 px-4 py-8 sm:px-6"
        >
          <h2 id="booking-title" className="title-display text-3xl">
            Agende sua mentoria
          </h2>
          <p className="mb-5 mt-2 text-lg text-muted-foreground">Leva cerca de 2 minutos.</p>
          <div className="surface-card p-4 sm:p-6">
            <Suspense fallback={<BookingSkeleton />}>
              <MentorshipRequestTabs />
            </Suspense>
          </div>
        </section>

        <MentorsSection mentors={mentors} />

        <GroupsSection groups={groups} />

        <ProductsSection />

        <FaqSection />
      </main>

      <SiteFooter />
      <ThumbDock />
    </>
  );
}
