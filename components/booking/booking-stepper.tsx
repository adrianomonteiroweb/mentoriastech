"use client";

import { useEffect, useRef } from "react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface BookingStepperProps {
  steps: string[];
  currentStep: number;
  direction: "forward" | "backward";
  children: React.ReactNode;
}

export function BookingStepper({
  steps,
  currentStep,
  direction,
  children,
}: BookingStepperProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const previousStep = useRef(currentStep);

  // A cada etapa, leva o foco à nova pergunta e o topo do wizard à área visível.
  useEffect(() => {
    if (previousStep.current === currentStep) return;
    previousStep.current = currentStep;

    const root = rootRef.current;
    root
      ?.querySelector<HTMLElement>("[data-step-heading]")
      ?.focus({ preventScroll: true });
    if (root && root.getBoundingClientRect().top < 64) {
      root.scrollIntoView?.({ block: "start" });
    }
  }, [currentStep]);

  return (
    <div ref={rootRef} className="flex scroll-mt-24 flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex items-center flex-wrap justify-between gap-x-3 text-base text-muted-foreground">
          <span>
            Passo {currentStep + 1} de {steps.length}
          </span>
          <span className="font-bold text-foreground">{steps[currentStep]}</span>
        </div>
        <Progress
          value={((currentStep + 1) / steps.length) * 100}
          aria-label="Progresso da solicitação"
          className="h-2.5 border border-input"
        />
      </div>

      <div
        key={currentStep}
        className={cn(
          "animate-in fade-in duration-300",
          direction === "forward" ? "slide-in-from-right-4" : "slide-in-from-left-4",
        )}
      >
        {children}
      </div>
    </div>
  );
}
