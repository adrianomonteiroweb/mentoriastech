"use client";

import { Instagram, Linkedin, MessageCircle } from "lucide-react";
import { SUPPORT_WHATSAPP_NUMBER } from "@/lib/whatsapp";
import { trackPageEvent } from "@/lib/track-page";

const links = [
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/company/mentoriastech",
    icon: Linkedin,
  },
  {
    label: "WhatsApp",
    href: `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}`,
    icon: MessageCircle,
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com/mentoriastech/",
    icon: Instagram,
  },
];

export function SocialLinks() {
  return (
    <nav className="flex flex-wrap gap-3" aria-label="Redes sociais">
      {links.map((link) => (
        <a
          key={link.label}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={link.label}
          title={link.label}
          onClick={() => trackPageEvent("click", "social_link")}
          className="icon-btn text-foreground"
        >
          <link.icon className="h-5 w-5" />
          <span className="sr-only">{link.label}</span>
        </a>
      ))}
    </nav>
  );
}
