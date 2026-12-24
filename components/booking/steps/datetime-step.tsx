"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { ScheduleSlot } from "@/lib/types/booking";
import { formatDayOfWeek } from "@/lib/booking/mentor-schedule";
import { EloMascot } from "@/components/elo-mascot";
import { Button } from "@/components/ui/button";
import { Choice, ChoiceGroup } from "../choice-group";
import { StepHeading } from "../step-heading";
import { StepNavigation } from "../step-navigation";

/** Dias por vez: poucas opções na tela, com o resto a um toque. */
const DAYS_PER_PAGE = 5;

interface DateTimeStepProps {
  slots: ScheduleSlot[];
  slotsLoading: boolean;
  slotsError?: boolean;
  onRetry?: () => void;
  selectedSlotId: string;
  selectedSessionDate?: string;
  onSelectSlot: (
    slotId: string,
    sessionDate: string,
    startTime: string,
    dayName: string,
  ) => void;
  onNext: () => void;
  onBack: () => void;
}

function groupByDate(slots: ScheduleSlot[]) {
  const days = new Map<string, ScheduleSlot[]>();
  for (const slot of slots) {
    const list = days.get(slot.date);
    if (list) list.push(slot);
    else days.set(slot.date, [slot]);
  }
  return Array.from(days, ([date, daySlots]) => {
    const [, month, day] = date.split("-");
    const weekday = formatDayOfWeek(new Date(`${date}T12:00:00`).getDay(), "long");
    return { date, weekday, dateLabel: `${day}/${month}`, slots: daySlots };
  });
}

export function DateTimeStep({
  slots,
  slotsLoading,
  slotsError = false,
  onRetry,
  selectedSlotId,
  selectedSessionDate = "",
  onSelectSlot,
  onNext,
  onBack,
}: DateTimeStepProps) {
  // Sem slotId persistido não há como reservar, então o horário nem é oferecido.
  const available = slots.filter((slot) => slot.isAvailable && slot.slotId);
  const days = groupByDate(available);
  const selectedDay = days.findIndex((day) => day.date === selectedSessionDate);
  const [visibleDays, setVisibleDays] = useState(() => Math.max(DAYS_PER_PAGE, selectedDay + 1));

  if (slotsLoading) {
    return (
      <div
        className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"
        role="status"
      >
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Carregando horários...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <StepHeading
        title="Quando fica melhor para você?"
        description={available.length > 0 ? "Horários de Brasília." : undefined}
      />

      {available.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-4 text-center" role="status">
          <EloMascot pose={slotsError ? "erro" : "vazio"} height={120} />
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            {slotsError
              ? "Não foi possível carregar os horários agora. Tente novamente em instantes."
              : "Todos os horários disponíveis já foram preenchidos. Novos horários são liberados no início de cada mês."}
          </p>
          {slotsError && onRetry && (
            <Button type="button" variant="outline" className="min-h-11" onClick={onRetry}>
              Tentar novamente
            </Button>
          )}
        </div>
      ) : (
        <>
          {available.length <= 2 && (
            <p className="text-base font-bold text-foreground">
              {available.length === 1
                ? "Resta 1 horário disponível."
                : `Restam ${available.length} horários disponíveis.`}
            </p>
          )}
          <ChoiceGroup label="Horários disponíveis" className="flex flex-col divide-y divide-border">
            {days.slice(0, visibleDays).map((day) => (
              <div key={day.date} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                <p className="w-24 shrink-0 leading-tight">
                  <span className="block font-bold text-foreground">{day.weekday}</span>
                  <span className="text-sm text-muted-foreground">{day.dateLabel}</span>
                </p>
                <div className="flex flex-1 flex-wrap gap-2">
                  {day.slots.map((slot) => {
                    // O mesmo slot se repete em várias datas: só slotId + data
                    // identificam a ocorrência.
                    const isSelected =
                      selectedSlotId === slot.slotId && selectedSessionDate === slot.date;
                    const isEarliest = slot === available[0];
                    return (
                      <Choice
                        key={slot.id}
                        bare
                        selected={isSelected}
                        tabbable={selectedSlotId ? isSelected : isEarliest}
                        aria-label={`${day.weekday}, ${day.dateLabel}, às ${slot.startTime}${isEarliest ? ", mais próximo" : ""}`}
                        onSelect={() =>
                          onSelectSlot(slot.slotId, slot.date, slot.startTime, slot.dayName)
                        }
                        className={`min-h-12 min-w-20 rounded-xl border-2 px-4 text-center text-lg font-bold ${
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground underline decoration-2 underline-offset-4"
                            : "border-input bg-card text-foreground hover:border-primary hover:bg-muted"
                        }`}
                      >
                        <span className="block leading-tight">{slot.startTime}</span>
                        {isEarliest && (
                          <span
                            className={`block text-xs font-normal leading-tight ${isSelected ? "" : "text-muted-foreground"}`}
                          >
                            mais próximo
                          </span>
                        )}
                      </Choice>
                    );
                  })}
                </div>
              </div>
            ))}
          </ChoiceGroup>
          {days.length > visibleDays && (
            <button
              type="button"
              onClick={() => setVisibleDays((count) => count + DAYS_PER_PAGE)}
              className="min-h-11 self-center rounded-lg px-3 font-bold text-primary underline decoration-2 underline-offset-4"
            >
              Ver mais datas
            </button>
          )}
        </>
      )}

      <StepNavigation
        onBack={onBack}
        onNext={onNext}
        canGoNext={!!selectedSlotId}
        isFirst={false}
        isLast={false}
      />
    </div>
  );
}
