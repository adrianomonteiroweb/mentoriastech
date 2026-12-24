import Image from "next/image";
import { cn } from "@/lib/utils";

// Dimensões reais dos arquivos em public/images/elo (scripts/build-elo-mascot.cjs).
const POSES = {
  acenando: { width: 295, height: 520 },
  comemorando: { width: 394, height: 520 },
  duvida: { width: 341, height: 520 },
  erro: { width: 280, height: 520 },
  lendo: { width: 221, height: 520 },
  lupa: { width: 272, height: 520 },
  prancheta: { width: 331, height: 520 },
  vazio: { width: 469, height: 520 },
} as const;

export type EloPose = keyof typeof POSES;

interface EloMascotProps {
  pose: EloPose;
  /** Altura em pixels; a largura acompanha a proporção da pose. */
  height: number;
  /** Só quando a imagem informa algo que o texto ao lado não diz. */
  alt?: string;
  /** Apenas para a imagem visível no primeiro carregamento. */
  priority?: boolean;
  className?: string;
}

/**
 * Elo-27, mascote da MentoriasTech. O halo claro no tema escuro garante contraste
 * entre o azul-marinho do personagem e o fundo do site.
 */
export function EloMascot({ pose, height, alt = "", priority = false, className }: EloMascotProps) {
  const size = POSES[pose];
  const width = Math.round((height * size.width) / size.height);

  return (
    <span
      className={cn("relative inline-flex shrink-0", className)}
      style={{ width, height }}
      aria-hidden={alt ? undefined : true}
    >
      <span className="absolute inset-[5%] hidden rounded-full bg-sky-200/25 blur-xl dark:block" />
      <Image
        src={`/images/elo/${pose}.webp`}
        alt={alt}
        width={width}
        height={height}
        priority={priority}
        className="relative h-full w-full object-contain"
      />
    </span>
  );
}
