import { BRAND_MARK } from "@/components/product-logo";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "text-xl",
  md: "text-2xl",
} as const;

/** Marca horizontal "</> MentoriasTech", como nos posts. Cresce com o texto. */
export function SiteLogo({
  size = "sm",
  className,
}: {
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[0.35em] whitespace-nowrap font-display font-extrabold leading-none tracking-tight text-foreground",
        SIZES[size],
        className,
      )}
    >
      <svg
        viewBox="3 4 95 60"
        className="h-[0.8em] w-auto shrink-0 fill-primary"
        aria-hidden="true"
        focusable="false"
      >
        <path d={BRAND_MARK} />
      </svg>
      <span>
        Mentorias<span className="text-primary">Tech</span>
      </span>
    </span>
  );
}
