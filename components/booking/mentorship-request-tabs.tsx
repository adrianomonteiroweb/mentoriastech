"use client";

import { useSearchParams } from "next/navigation";
import { UnifiedBookingForm } from "@/components/booking/unified-booking-form";

export function MentorshipRequestTabs() {
  // `?mentor=<id>` (cards de mentores da home) pré-filtra os temas do wizard.
  const mentorId = useSearchParams()?.get("mentor") || null;
  return <UnifiedBookingForm mentorFilterId={mentorId} />;
}
