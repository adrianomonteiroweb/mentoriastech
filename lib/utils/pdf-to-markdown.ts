import { extractText } from "unpdf"

export async function extractPdfText(
  buffer: ArrayBuffer,
): Promise<string | null> {
  try {
    // Uma string por página; o Postgres não aceita o caractere nulo em colunas text.
    const { text: pages } = await extractText(new Uint8Array(buffer))
    const text = pages.join("\n\n").replaceAll("\u0000", "").trim()
    if (!text) {
      console.warn("[pdf-to-markdown] PDF sem conteudo textual extraivel")
      return null
    }
    return text
  } catch (error) {
    console.error("[pdf-to-markdown] Falha na extracao:", error)
    return null
  }
}
