// Ferramentas de Minhas Mentorias temporariamente indisponíveis.
// Para voltar com uma, remova a rota daqui e descomente-a no menu e na grade.
const DISABLED_MENTEE_TOOLS = [
  "trilha",
  "curriculo",
  "linkedin",
  "oportunidades",
  "receber-vagas",
  "plano-de-estudos",
  "sprint",
]

const JOBSTECH_URL = "https://jobstech.com.br"
const ARTIGOSTECH_URL = "https://artigostech.com.br"

// Vagas e conteúdos viraram produtos próprios. Os dois sites aceitam os ids
// antigos, então links já compartilhados continuam funcionando.
const MOVED_PAGES = [
  ["/jobs/insights", `${JOBSTECH_URL}/radar`],
  ["/jobs/:id", `${JOBSTECH_URL}/vagas/:id`],
  ["/jobs", JOBSTECH_URL],
  ["/content/:id", `${ARTIGOSTECH_URL}/c/:id`],
  ["/content", `${ARTIGOSTECH_URL}/conteudos`],
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },
  async redirects() {
    return [
      ...MOVED_PAGES.map(([source, destination]) => ({ source, destination, permanent: true })),
      {
        source: "/minhas-mentorias/ferramentas",
        destination: "/minhas-mentorias/dados",
        permanent: false,
      },
      ...DISABLED_MENTEE_TOOLS.map((tool) => ({
        source: `/minhas-mentorias/${tool}/:path*`,
        destination: "/minhas-mentorias/historico",
        permanent: false,
      })),
    ]
  },
}

export default nextConfig
