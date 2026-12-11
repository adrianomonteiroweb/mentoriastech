"use client";

import { useRef } from "react";
import { Check } from "lucide-react";
import type { TopicMentorOption } from "@/lib/booking/topic-groups";
import { getInitials } from "@/lib/booking/mentor-display";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { StepNavigation } from "../step-navigation";

interface MentorStepProps {
  topicName: string;
  options: TopicMentorOption[];
  selectedMentorId: string;
  onSelect: (mentorId: string, mentorName: string) => void;
  onNext: () => void;
  onBack: () => void;
}

export function MentorStep({
  topicName,
  options,
  selectedMentorId,
  onSelect,
  onNext,
  onBack,
}: MentorStepProps) {
  const announceRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false;

  function handleSelect(option: TopicMentorOption) {
    onSelect(option.mentorId, option.mentorName);
    if (announceRef.current) {
      announceRef.current.textContent = `${option.mentorName} selecionado.`;
    }
    setTimeout(onNext, prefersReducedMotion ? 0 : 400);
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        ref={announceRef}
        className="sr-only"
        aria-live="polite"
        aria-atomic="true"
      />

      <p className="text-sm text-muted-foreground">
        Com quem você quer conversar sobre{" "}
        <span className="font-medium text-foreground">{topicName}</span>?
      </p>

      <div
        className="grid grid-cols-1 gap-2 sm:grid-cols-2"
        role="radiogroup"
        aria-label="Mentores disponíveis para este tema"
      >
        {options.map((option) => {
          const isSelected = option.mentorId === selectedMentorId;
          return (
            <button
              key={option.mentorId}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={option.mentorName}
              onClick={() => handleSelect(option)}
              className={cn(
                "flex min-h-[64px] items-center gap-3 rounded-lg border p-3 text-left transition-all duration-200",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                isSelected
                  ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                  : "border-border bg-card hover:border-muted-foreground/30",
              )}
            >
              <Avatar className="h-11 w-11 border border-border">
                {option.avatarUrl && (
                  <AvatarImage src={option.avatarUrl} alt="" />
                )}
                <AvatarFallback className="bg-primary/15 text-sm font-semibold text-primary">
                  {getInitials(option.mentorName)}
                </AvatarFallback>
              </Avatar>
              <span className="flex-1 text-base font-semibold leading-tight text-foreground">
                {option.mentorName}
              </span>
              {isSelected && (
                <Check className="h-4 w-4 text-primary" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      <StepNavigation
        onBack={onBack}
        onNext={onNext}
        canGoNext={!!selectedMentorId}
        isFirst={false}
        isLast={false}
      />
    </div>
  );
}
