import type { Worn } from './worn'

export type Sort = 'new' | 'name' | 'most' | 'least' | 'posted'
export const SORTS: { id: Sort; name: string }[] = [
  { id: 'new', name: 'Newest first' },
  { id: 'name', name: 'A to Z' },
  { id: 'most', name: 'Worn most' },
  { id: 'least', name: 'Worn least' },
]
/** Only for fits, once one is posted. */
export const FIT_SORTS: typeof SORTS = [...SORTS, { id: 'posted', name: 'Posted first' }]

/** The list comes in with the newest first. Among those worn equally often, "least" starts with what was not worn for longest. */
export function sorted<T extends { id: string; name: string }>(list: T[], by: Sort, worn: Map<string, Worn>, posted?: Set<string>): T[] {
  if (by === 'new') return list
  if (by === 'posted') return [...list].sort((a, b) => Number(!!posted?.has(b.id)) - Number(!!posted?.has(a.id)))
  if (by === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name))
  const order = (a: T, b: T) => {
    const [x, y] = [worn.get(a.id), worn.get(b.id)]
    return (x?.times ?? 0) - (y?.times ?? 0) || (x?.last ?? '').localeCompare(y?.last ?? '')
  }
  return [...list].sort(by === 'least' ? order : (a, b) => order(b, a))
}
