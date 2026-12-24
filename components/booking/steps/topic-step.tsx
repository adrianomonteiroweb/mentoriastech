"use client";

import { useId, useState } from "react";
import { BookOpen, Check, Info, Loader2 } from "lucide-react";
import type { TopicItem } from "@/lib/types/booking";
import { findCatalogTopic } from "@/lib/booking/topic-catalog";
import { getFirstName, getInitials } from "@/lib/booking/mentor-display";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Choice, ChoiceGroup, useAutoAdvance } from "../choice-group";
import { StepHeading } from "../step-heading";
import { StepNavigation } from "../step-navigation";
import { TopicIcon } from "../topic-icon";

const PAID_BENEFITS = [
  "Plano de ação personalizado",
  "Acompanhamento próximo",
  "Preparação para o processo seletivo",
];

function formatPrice(amountCents: number, currency = "BRL"): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(
    amountCents / 100,
  );
}

interface TopicStepProps {
  topics: TopicItem[];
  selectedTopicId: string;
  loading: boolean;
  /** Tema indicado pela triagem (slug do catálogo). */
  suggestedSlug?: string | null;
  /** Presente quando a lista está reduzida à rota da triagem. */
  onShowAll?: () => void;
  onSelect: (topicId: string, topicName: string, category: "free" | "paid") => void;
  onNext: () => void;
  onBack: () => void;
}

export function TopicStep({
  topics,
  selectedTopicId,
  loading,
  suggestedSlug = null,
  onShowAll,
  onSelect,
  onNext,
  onBack,
}: TopicStepProps) {
  const advance = useAutoAdvance(onNext);

  if (loading) {
    return (
      <div
        className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"
        role="status"
      >
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Carregando temas...
      </div>
    );
  }

  const freeTopics = topics.filter((t) => t.category === "free");
  const paidTopics = topics.filter((t) => t.category === "paid");
  const ordered = [...freeTopics, ...paidTopics];
  const hasSelection = ordered.some((t) => t.id === selectedTopicId);

  const cardProps = (topic: TopicItem) => ({
    topic,
    isSelected: topic.id === selectedTopicId,
    tabbable: hasSelection ? topic.id === selectedTopicId : topic === ordered[0],
    onSelect: (byPointer: boolean) => {
      onSelect(topic.id, topic.name, topic.category);
      advance(byPointer);
    },
  });

  return (
    <div className="flex flex-col gap-5">
      <StepHeading title="Qual tema combina mais com o que você precisa destravar?" />

      {ordered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <BookOpen className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Nenhum tema disponível no momento.</p>
        </div>
      ) : (
        <ChoiceGroup label="Temas de mentoria disponíveis" className="flex flex-col gap-3">
          {freeTopics.map((topic) => (
            <FreeTopicCard
              key={topic.id}
              {...cardProps(topic)}
              isSuggested={
                Boolean(suggestedSlug) && findCatalogTopic(topic.name)?.slug === suggestedSlug
              }
            />
          ))}

          {paidTopics.length > 0 && (
            <>
              <p className="mt-3 text-sm font-medium text-muted-foreground">
                Quer ir mais fundo? Mentorias pagas
              </p>
              {paidTopics.map((topic) => (
                <PaidTopicCard key={topic.id} {...cardProps(topic)} />
              ))}
            </>
          )}
        </ChoiceGroup>
      )}

      {onShowAll && (
        <button
          type="button"
          onClick={onShowAll}
          className="min-h-11 self-center rounded-lg px-3 font-bold text-primary underline decoration-2 underline-offset-4"
        >
          Ver todos os temas
        </button>
      )}

      <StepNavigation
        onBack={onBack}
        onNext={onNext}
        canGoNext={hasSelection}
        isFirst={false}
        isLast={false}
      />
    </div>
  );
}

interface TopicCardProps {
  topic: TopicItem;
  isSelected: boolean;
  tabbable: boolean;
  onSelect: (byPointer: boolean) => void;
}

function FreeTopicCard({
  topic,
  isSelected,
  tabbable,
  onSelect,
  isSuggested,
}: TopicCardProps & { isSuggested: boolean }) {
  const descriptionId = useId();
  const mentors = topic.mentorOptions?.filter((option) => option.mentorId) ?? [];

  return (
    <Choice
      selected={isSelected}
      tabbable={tabbable}
      onSelect={onSelect}
      aria-label={`${topic.name}. Mentoria gratuita`}
      aria-describedby={topic.description ? descriptionId : undefined}
      className="flex gap-3"
    >
      <TopicIcon name={topic.name} className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        {isSuggested && (
          <span className="self-start rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-accent-foreground">
            Sugestão para você
          </span>
        )}
        <span className="font-semibold leading-snug text-foreground">{topic.name}</span>
        {topic.description && (
          <span id={descriptionId} className="text-sm leading-relaxed text-muted-foreground">
            {topic.description}
          </span>
        )}
        {mentors.length > 0 && (
          <span className="mt-0.5 flex items-center gap-2">
            <span className="flex -space-x-2" aria-hidden="true">
              {mentors.slice(0, 3).map((option) => (
                <Avatar key={option.mentorId} className="h-6 w-6 border-2 border-card">
                  {option.avatarUrl && <AvatarImage src={option.avatarUrl} alt="" />}
                  <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                    {getInitials(option.mentorName)}
                  </AvatarFallback>
                </Avatar>
              ))}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {mentors.length === 1
                ? `com ${getFirstName(mentors[0].mentorName)}`
                : `${mentors.length} mentores`}
            </span>
          </span>
        )}
      </span>
      {isSelected && <Check className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />}
    </Choice>
  );
}

/** Mentoria paga: selecionar direto ou abrir os detalhes. */
function PaidTopicCard({ topic, isSelected, tabbable, onSelect }: TopicCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const price = topic.amountCents ? formatPrice(topic.amountCents, topic.currency) : null;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border transition-colors",
        isSelected
          ? "border-primary bg-primary/5 ring-1 ring-primary"
          : "border-border bg-card hover:border-primary/50",
      )}
    >
      <Choice
        bare
        selected={isSelected}
        tabbable={tabbable}
        onSelect={onSelect}
        aria-label={`${topic.name}. Mentoria paga${price ? `, ${price}` : ""}`}
        className="flex w-full items-start justify-between gap-3 p-4 pb-2 focus-visible:ring-inset focus-visible:ring-offset-0"
      >
        <span className="font-semibold leading-snug text-foreground">{topic.name}</span>
        {price && <span className="shrink-0 text-sm font-semibold text-foreground">{price}</span>}
      </Choice>
      <button
        type="button"
        onClick={() => setDetailsOpen(true)}
        aria-label={`Ver mais detalhes sobre ${topic.name}`}
        className="flex min-h-11 items-center gap-1.5 px-4 pb-1 font-bold text-primary underline decoration-2 underline-offset-4 focus-visible:ring-inset focus-visible:ring-offset-0"
      >
        <Info className="h-4 w-4" aria-hidden="true" />
        Ver mais detalhes
      </button>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-h-[90vh] gap-4 overflow-y-auto p-4 sm:p-6">
          {topic.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- imagem de proporção variável; sem corte
            <img
              src={topic.imageUrl}
              alt=""
              className="mx-auto block max-h-[45vh] w-auto max-w-full rounded-xl border"
            />
          )}
          <DialogHeader>
            <DialogTitle>{topic.name}</DialogTitle>
            <DialogDescription>Mentoria paga{price ? ` · ${price}` : ""}</DialogDescription>
          </DialogHeader>
          {topic.description && (
            <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {topic.description}
            </p>
          )}
          <ul className="flex flex-col gap-2">
            {PAID_BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-center gap-2 text-sm">
                <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                {benefit}
              </li>
            ))}
          </ul>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setDetailsOpen(false)}
            >
              Fechar
            </Button>
            <Button
              type="button"
              className="min-h-11"
              onClick={() => {
                setDetailsOpen(false);
                onSelect(true);
              }}
            >
              Selecionar esta mentoria
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
