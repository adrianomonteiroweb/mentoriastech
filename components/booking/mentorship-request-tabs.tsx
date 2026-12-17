"use client";

import { useSearchParams } from "next/navigation";
import { UnifiedBookingForm } from "@/components/booking/unified-booking-form";

export function MentorshipRequestTabs() {
  const params = useSearchParams();
  // `?mentor=<id>` e `?tema=<slug>` vêm dos cards de mentores e de temas da home.
  return (
    <UnifiedBookingForm
      mentorFilterId={params?.get("mentor") || null}
      topicSlug={params?.get("tema") || null}
    />
  );
}
