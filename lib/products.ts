export type ProductId = "jobstech" | "artigostech"

export interface Product {
  id: ProductId
  name: string
  /** Nome curto na barra dos sites e na barra inferior. */
  shortLabel: string
  url: string
  /** O que a pessoa encontra lá, em uma frase. */
  description: string
  cta: string
  /** Versão curta do botão, para a abertura da home. */
  shortCta: string
}

export const JOBSTECH_URL = "https://jobstech.com.br"
export const ARTIGOSTECH_URL = "https://artigostech.com.br"

/** Produtos da MentoriasTech com site próprio. Os redirecionamentos dos
 *  endereços antigos (/jobs e /content) ficam em next.config.mjs. */
export const PRODUCTS: Product[] = [
  {
    id: "jobstech",
    name: "JobsTech",
    shortLabel: "Vagas",
    url: JOBSTECH_URL,
    description:
      "Vagas de tecnologia publicadas hoje, com uma busca que entende o que você escreve.",
    cta: "Ver vagas de hoje",
    shortCta: "Ver vagas",
  },
  {
    id: "artigostech",
    name: "ArtigosTech",
    shortLabel: "Artigos",
    url: ARTIGOSTECH_URL,
    description:
      "Artigos, vídeos, livros e links sobre tecnologia e carreira, com as fontes à vista.",
    cta: "Explorar conteúdos",
    shortCta: "Ler artigos",
  },
]

/** Página de um conteúdo a partir do id do banco, que é o mesmo nos dois sites. */
export function contentUrl(id: string) {
  return `${ARTIGOSTECH_URL}/c/${id}`
}
