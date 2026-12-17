"use client";

import { Check } from "lucide-react";
import type { TopicMentorOption } from "@/lib/booking/topic-groups";
import { getInitials } from "@/lib/booking/mentor-display";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Choice, ChoiceGroup, useAutoAdvance } from "../choice-group";
import { StepHeading } from "../step-heading";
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
  const advance = useAutoAdvance(onNext);

  return (
    <div className="flex flex-col gap-5">
      <StepHeading title="Com quem você quer conversar?" description={topicName} />

      <ChoiceGroup
        label="Mentores disponíveis para este tema"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {options.map((option, index) => {
          const isSelected = option.mentorId === selectedMentorId;
          return (
            <Choice
              key={option.mentorId}
              selected={isSelected}
              tabbable={isSelected || (!selectedMentorId && index === 0)}
              aria-label={option.mentorName}
              onSelect={(byPointer) => {
                onSelect(option.mentorId, option.mentorName);
                advance(byPointer);
              }}
              className="flex items-center gap-3"
            >
              <Avatar className="h-11 w-11 border border-border">
                {option.avatarUrl && <AvatarImage src={option.avatarUrl} alt="" />}
                <AvatarFallback className="bg-primary/15 text-sm font-semibold text-primary">
                  {getInitials(option.mentorName)}
                </AvatarFallback>
              </Avatar>
              <span className="flex-1 font-semibold leading-tight text-foreground">
                {option.mentorName}
              </span>
              {isSelected && <Check className="h-5 w-5 text-primary" aria-hidden="true" />}
            </Choice>
          );
        })}
      </ChoiceGroup>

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
