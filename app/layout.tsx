import type { Metadata, Viewport } from 'next'
import {
  Atkinson_Hyperlegible_Mono,
  Atkinson_Hyperlegible_Next,
  Bricolage_Grotesque,
} from 'next/font/google'

import 'react-phone-number-input/style.css'
import './globals.css'
import { PWARegister } from '@/components/pwa-register'
import { InstallPrompt } from '@/components/install-prompt'
import { ReadingPrefsProvider } from '@/components/reading-prefs'
import { Toaster } from '@/components/ui/sonner'
import { PREFS_SCRIPT } from '@/lib/prefs-script'
import { SITE_URL } from '@/lib/site'

// Atkinson Hyperlegible foi desenhada pelo Braille Institute para baixa visão:
// diferencia I, l e 1. A Bricolage é a letra dos títulos dos posts.
const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ['latin'],
  variable: '--font-atkinson-next',
  display: 'swap',
  adjustFontFallback: false,
})
const atkinsonMono = Atkinson_Hyperlegible_Mono({
  subsets: ['latin'],
  variable: '--font-atkinson-mono',
  display: 'swap',
  adjustFontFallback: false,
  preload: false,
})
const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-bricolage',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'MentoriasTech | Mentorias em Tecnologia',
    template: '%s | MentoriasTech',
  },
  description:
    'Plataforma de mentorias em desenvolvimento de software e carreira em tecnologia. Ferramentas de IA grátis para currículo e carreira. Conecte-se. Cresça. Transforme.',
  manifest: '/manifest.json',
  applicationName: 'MentoriasTech',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'MentoriasTech',
  },
  icons: {
    icon: '/icons/icon.svg',
    apple: '/icons/icon.svg',
  },
  formatDetection: {
    telephone: false,
  },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: 'MentoriasTech',
    url: SITE_URL,
    title: 'MentoriasTech | Mentorias em Tecnologia',
    description:
      'Mentorias em tech e ferramentas de IA grátis para currículo e carreira.',
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f2f5fc' },
    { media: '(prefers-color-scheme: dark)', color: '#07172e' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${atkinson.variable} ${atkinsonMono.variable} ${bricolage.variable} font-sans antialiased`}>
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
        {/* JSON-LD renderizado no body, conforme o padrão do Next.js. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              name: "MentoriasTech",
              url: SITE_URL,
              logo: `${SITE_URL}/icons/icon.svg`,
              description:
                "Plataforma de mentorias em desenvolvimento de software e carreira em tecnologia.",
              sameAs: [
                "https://www.linkedin.com/company/mentoriastech",
                "https://www.instagram.com/mentoriastech/",
              ],
            }),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "MentoriasTech",
              url: SITE_URL,
            }),
          }}
        />
        <ReadingPrefsProvider>
          {children}
          <PWARegister />
          <InstallPrompt />
          <Toaster richColors closeButton position="top-right" />
        </ReadingPrefsProvider>
      </body>
    </html>
  )
}
