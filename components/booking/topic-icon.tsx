import {
  BookOpen,
  Code,
  Compass,
  FileText,
  Globe,
  Languages,
  LifeBuoy,
  MessageSquare,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { findCatalogTopic } from "@/lib/booking/topic-catalog";

const ICON_BY_SLUG: Record<string, LucideIcon> = {
  "transicao-de-carreira": Compass,
  "curriculo-linkedin-portfolio": FileText,
  "processos-seletivos": MessageSquare,
  "sos-sobrecarga": LifeBuoy,
  "programacao-do-zero": Code,
  "desenvolvimento-web": Globe,
  "desenvolvimento-com-ia": Sparkles,
  "ingles-tech": Languages,
};

export function TopicIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICON_BY_SLUG[findCatalogTopic(name)?.slug ?? ""] ?? BookOpen;
  return <Icon className={className} aria-hidden="true" />;
}
