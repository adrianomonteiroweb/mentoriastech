import { EloMascot, type EloPose } from "@/components/elo-mascot";

/** Pergunta da etapa. Recebe o foco quando o wizard muda de etapa. */
export function StepHeading({
  title,
  description,
  elo,
}: {
  title: string;
  description?: React.ReactNode;
  elo?: EloPose;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <h3
          data-step-heading
          tabIndex={-1}
          className="text-balance text-lg font-semibold leading-snug text-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
        >
          {title}
        </h3>
        {description && (
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      {elo && <EloMascot pose={elo} height={72} />}
    </div>
  );
}
