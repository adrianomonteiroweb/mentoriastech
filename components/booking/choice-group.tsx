"use client";

import { useCallback, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const ARROW_STEP: Record<string, number> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
};

/** Grupo de escolha única com setas do teclado, como rádios nativos. */
export function ChoiceGroup({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const step = ARROW_STEP[event.key];
    const current = event.target as HTMLElement;
    if (!step || current.getAttribute("role") !== "radio") return;

    event.preventDefault();
    const radios = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not(:disabled)'),
    );
    const next = radios[(radios.indexOf(current) + step + radios.length) % radios.length];
    next.focus();
    next.click();
  }

  return (
    <div role="radiogroup" aria-label={label} className={className} onKeyDown={handleKeyDown}>
      {children}
    </div>
  );
}

interface ChoiceProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onSelect" | "onClick"> {
  selected: boolean;
  /** Entra na ordem do Tab: a opção marcada ou, sem nenhuma, a primeira. */
  tabbable: boolean;
  /** `byPointer` é false em escolhas feitas pelo teclado. */
  onSelect: (byPointer: boolean) => void;
  /** Remove a moldura padrão, para cartões com layout próprio. */
  bare?: boolean;
}

export function Choice({
  selected,
  tabbable,
  onSelect,
  bare = false,
  className,
  children,
  ...props
}: ChoiceProps) {
  return (
    <button
      {...props}
      type="button"
      role="radio"
      aria-checked={selected}
      tabIndex={tabbable ? 0 : -1}
      // Cliques disparados por teclado (Enter, espaço, setas) têm detail 0.
      onClick={(event) => onSelect(event.detail > 0)}
      className={cn(
        "min-h-14 text-left transition-colors",
        !bare && "rounded-2xl border-2 p-4",
        !bare &&
          (selected
            ? "border-primary bg-accent font-bold ring-2 ring-primary"
            : "border-input bg-card hover:border-primary hover:bg-muted"),
        className,
      )}
    >
      {children}
    </button>
  );
}

const ADVANCE_DELAY_MS = 250;

/**
 * Avança após um toque ou clique, com uma pausa para a seleção ser percebida.
 * Pelo teclado não avança: quem navega com setas precisa poder passar pelas opções.
 */
export function useAutoAdvance(onNext: () => void) {
  const latestOnNext = useRef(onNext);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    latestOnNext.current = onNext;
  }, [onNext]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return useCallback((byPointer: boolean) => {
    clearTimeout(timer.current);
    if (!byPointer) return;
    timer.current = setTimeout(() => latestOnNext.current(), ADVANCE_DELAY_MS);
  }, []);
}
