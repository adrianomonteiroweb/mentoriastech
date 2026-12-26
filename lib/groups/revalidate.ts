import { revalidatePath } from "next/cache"

/** Atualiza as páginas públicas em cache que mostram a situação e as vagas. */
export function revalidateGroupPages() {
  revalidatePath("/")
  revalidatePath("/grupos")
}
