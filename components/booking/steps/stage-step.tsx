"use client";

import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  MENTEE_GOAL_MAX_LENGTH,
  STAGE_OPTIONS,
  type StageValue,
} from "@/lib/booking/topic-catalog";
import { Choice, ChoiceGroup } from "../choice-group";
import { StepHeading } from "../step-heading";
import { StepNavigation } from "../step-navigation";

interface StageStepProps {
  stage: StageValue;
  goal: string;
  onChangeStage: (stage: StageValue) => void;
  onChangeGoal: (goal: string) => void;
  onNext: () => void;
  onBack: () => void;
}

export function StageStep({
  stage,
  goal,
  onChangeStage,
  onChangeGoal,
  onNext,
  onBack,
}: StageStepProps) {
  return (
    <div className="flex flex-col gap-5">
      <StepHeading title="Em qual momento você está hoje?" />

      <ChoiceGroup label="Momento atual" className="flex flex-col gap-2">
        {STAGE_OPTIONS.map((option, index) => {
          const isSelected = stage === option.value;
          return (
            <Choice
              key={option.value}
              selected={isSelected}
              tabbable={isSelected || (!stage && index === 0)}
              onSelect={() => onChangeStage(option.value)}
              className="flex items-center justify-between gap-3 py-3 font-medium leading-snug"
            >
              {option.label}
              {isSelected && (
                <Check className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              )}
            </Choice>
          );
        })}
      </ChoiceGroup>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="booking-goal" className="text-sm font-medium text-foreground">
          Em uma frase, o que você quer sair dessa mentoria sabendo ou decidindo?{" "}
          <span className="font-normal text-muted-foreground">(opcional)</span>
        </label>
        <Input
          id="booking-goal"
          value={goal}
          maxLength={MENTEE_GOAL_MAX_LENGTH}
          onChange={(event) => onChangeGoal(event.target.value)}
          placeholder="Ex.: por onde começar no front-end"
          className="h-12 rounded-xl text-base"
        />
      </div>

      <StepNavigation
        onBack={onBack}
        onNext={onNext}
        canGoNext={Boolean(stage)}
        isFirst={false}
        isLast={false}
      />
    </div>
  );
}
