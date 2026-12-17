import { SelectItem } from "@/components/ui/select"

interface TopicOption {
  id: string
  name: string
}

/**
 * Opções de tema para os formulários do painel. /api/topics traz um item por
 * mentor, então o mesmo tema pode vir repetido. O tema atual entra na lista mesmo
 * que já tenha saído do ar, para o campo não aparecer vazio.
 */
export function TopicSelectItems({
  topics,
  current,
}: {
  topics: TopicOption[]
  current?: TopicOption | null
}) {
  const options = new Map(topics.map((topic) => [topic.id, topic.name]))
  if (current && !options.has(current.id)) options.set(current.id, current.name)

  return Array.from(options, ([id, name]) => (
    <SelectItem key={id} value={id}>
      {name}
    </SelectItem>
  ))
}
