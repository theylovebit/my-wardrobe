/** A group that a person makes, of pieces or of ideas. Something can be in any number of them. */
export interface Collection {
  id: string
  name: string
  holds: 'pieces' | 'ideas'
  /** The ids of what is in it. */
  members: string[]
}

export const LONGEST_NAME = 60

export function withMembers(all: Collection[], id: string, members: string[], on: boolean): Collection[] {
  return all.map((c) => (c.id !== id ? c : { ...c, members: on ? [...new Set([...c.members, ...members])] : c.members.filter((m) => !members.includes(m)) }))
}

/** For something that was deleted. */
export const withoutMember = (all: Collection[], id: string): Collection[] => (all.some((c) => c.members.includes(id)) ? all.map((c) => ({ ...c, members: c.members.filter((m) => m !== id) })) : all)

/** The collections to show next to some pieces or ideas: the ones with any of these in them, and the empty ones. */
export function collectionsOf<T extends { id: string }>(all: Collection[], holds: Collection['holds'], things: T[]): { collection: Collection; things: T[] }[] {
  return all
    .filter((c) => c.holds === holds)
    .map((collection) => ({ collection, things: things.filter((t) => collection.members.includes(t.id)) }))
    .filter(({ collection, things }) => things.length || !collection.members.length)
}

/** The name as it is saved, or why it can't be used. */
export function checkName(text: string, others: Collection[]): { name: string } | { problem: string } {
  const name = text.trim().replace(/\s+/g, ' ')
  if (!name) return { problem: 'Give your collection a name.' }
  if (others.some((c) => c.name.toLowerCase() === name.toLowerCase())) return { problem: `You already have a collection called “${name}”.` }
  return { name }
}
