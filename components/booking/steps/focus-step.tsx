"use client";

import { ChevronRight, CodeXml, Compass, LifeBuoy, type LucideIcon } from "lucide-react";
import { FOCUS_OPTIONS, type FocusValue } from "@/lib/booking/topic-catalog";
import { Choice, ChoiceGroup, useAutoAdvance } from "../choice-group";
import { StepHeading } from "../step-heading";
import { StepNavigation } from "../step-navigation";

const ICONS: Record<Exclude<FocusValue, "">, LucideIcon> = {
  carreira: Compass,
  tecnico: CodeXml,
  travado: LifeBuoy,
};

interface FocusStepProps {
  selected: FocusValue;
  onSelect: (focus: FocusValue) => void;
  /** Pula a pergunta e mostra todos os temas. */
  onSkip: () => void;
  onNext: () => void;
}

export function FocusStep({ selected, onSelect, onSkip, onNext }: FocusStepProps) {
  const advance = useAutoAdvance(onNext);

  return (
    <div className="flex flex-col gap-5">
      <StepHeading
        title="Qual é o seu foco principal agora?"
        description="Com a resposta, o Elo-27 indica o tema e o mentor certos."
        elo="duvida"
      />

      <ChoiceGroup label="Foco principal" className="flex flex-col gap-3">
        {FOCUS_OPTIONS.map((option, index) => {
          const Icon = ICONS[option.value];
          const isSelected = selected === option.value;
          return (
            <Choice
              key={option.value}
              selected={isSelected}
              tabbable={isSelected || (!selected && index === 0)}
              onSelect={(byPointer) => {
                onSelect(option.value);
                advance(byPointer);
              }}
              className="flex items-center gap-3"
            >
              <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-snug text-foreground">
                  {option.title}
                </span>
                <span className="mt-0.5 block text-sm text-muted-foreground">
                  {option.description}
                </span>
              </span>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </Choice>
          );
        })}
      </ChoiceGroup>

      <button
        type="button"
        onClick={onSkip}
        className="min-h-11 self-center rounded-lg px-3 font-bold text-primary underline decoration-2 underline-offset-4"
      >
        Já sei o tema, ver todos
      </button>

      {/* Só aparece quando há escolha: pelo toque o avanço é automático. */}
      {selected && (
        <StepNavigation onBack={() => {}} onNext={onNext} canGoNext isFirst isLast={false} />
      )}
    </div>
  );
}
