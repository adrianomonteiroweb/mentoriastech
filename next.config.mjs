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
