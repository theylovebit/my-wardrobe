import { CATALOG, commonness, groupOf, isCalled, isForOthers, isOld, isRare, searchable, type Wearer } from './catalog'
import type { Frame } from './photo'
import { tidySize } from './sizes'
import type { ToBuy } from './tobuy'

/** Where a piece goes on an outfit. */
export type Slot = 'head' | 'base' | 'outer' | 'full' | 'bottom' | 'shoes' | 'socks' | 'accessories'
export type Part = 'head' | 'tops' | 'jackets' | 'full' | 'bottoms' | 'shoes' | 'accessories'

export interface ClothingType {
  id: string
  name: string
  slot: Slot
}

export interface Item {
  id: string
  name: string
  /** Id of a built-in or custom clothing type. */
  kind: string
  owned: boolean
  details: Record<string, string>
  /** Where the photo is stored, if there is one. */
  photo: string | null
  /** A link that can be shown right now. It expires, so it is never stored. */
  photoUrl?: string
  /** Where the photo it was cut out of is stored, and which part of that it shows. */
  source?: (Source & {
    /** The cut out picture before its edges were cleaned, to go back to. */
    old?: Source
  }) | null
  /** Set while the piece is on the to-buy list. */
  to_buy?: ToBuy | null
  /** On the to-buy list this means "want most". */
  favorite?: boolean
  /** The day it was moved here from the to-buy list, and what it cost if that is known. */
  bought?: { on: string; price?: number; /** What the list said, for when it goes back there. */ note?: string; most?: boolean; idea?: boolean } | null
}

type Source = { photo: string } & Frame
/** Every stored picture that belongs to a piece. */
export const photosOf = (i?: Pick<Item, 'photo' | 'source'>) => [i?.photo, i?.source?.photo, i?.source?.old?.photo].filter((p) => !!p) as string[]

export const blankItem = (): Item => ({ id: crypto.randomUUID(), name: '', kind: '', owned: true, details: {}, photo: null })

export const PARTS: { id: Part; name: string }[] = [
  { id: 'head', name: 'Head' },
  { id: 'tops', name: 'Tops' },
  { id: 'jackets', name: 'Jackets' },
  { id: 'bottoms', name: 'Bottoms' },
  { id: 'full', name: 'Full body' },
  { id: 'shoes', name: 'Shoes' },
  { id: 'accessories', name: 'Accessories' },
]

export const SLOTS: { id: Slot; name: string; part: Part }[] = [
  { id: 'head', name: 'Head', part: 'head' },
  { id: 'base', name: 'Tops', part: 'tops' },
  { id: 'outer', name: 'Jackets', part: 'jackets' },
  { id: 'full', name: 'Full body', part: 'full' },
  { id: 'bottom', name: 'Bottoms', part: 'bottoms' },
  { id: 'shoes', name: 'Shoes', part: 'shoes' },
  { id: 'socks', name: 'Socks', part: 'shoes' },
  { id: 'accessories', name: 'Accessories', part: 'accessories' },
]

export const BUILT_IN_TYPES: ClothingType[] = CATALOG.map(({ id, name, slot }) => ({ id, name, slot }))

/** So many types are in sight at first. The others are one tap away. */
const IN_SIGHT = 14
/** The types to choose from for a piece in one area: the common ones, and all that are in use. */
export function commonTypes(part: Part, types: ClothingType[], who: Wearer, used: string[]): { name: string; types: ClothingType[] }[] {
  const mine = (t: ClothingType) => used.includes(t.id) || groupOf(t.id) === undefined
  const all = types.filter((t) => partOf(t) === part && (mine(t) || (!isOld(t.id) && !isForOthers(t.id, who))))
  // Accessories are many different things, so they stay in their groups.
  if (part === 'accessories') return inGroups(all.filter((t) => mine(t) || commonness(t.id, who) >= 10 && !isRare(t.id)))
  const first = all.filter((t) => groupOf(t.id) !== undefined).slice(0, IN_SIGHT)
  return [{ name: '', types: all.filter((t) => first.includes(t) || mine(t)) }]
}
/** Types under their headings, in the order in which they come. Types that a person added are last. */
export function inGroups(types: ClothingType[]): { name: string; types: ClothingType[] }[] {
  const names = [...new Set(types.flatMap((t) => groupOf(t.id) ?? []))]
  return [...names.map((name) => ({ name, types: types.filter((t) => groupOf(t.id) === name) })), { name: 'Your own', types: types.filter((t) => groupOf(t.id) === undefined) }].filter((g) => g.types.length)
}
/** Every type of an area, or those with this name in all areas. */
export const findTypes = (part: Part, types: ClothingType[], text: string) => types.filter((t) => !isOld(t.id) && (text.trim() ? isCalled(t.id, t.name, text.trim()) : partOf(t) === part))

/** The built-in types and those that the person added, the most common first. */
export function allTypes(custom: ClothingType[], who: Wearer): ClothingType[] {
  // Some types became built in after people had already added them, and theirs stays.
  const builtIn = BUILT_IN_TYPES.filter((t) => !findByName(custom, t.name))
  return [...builtIn.sort((a, b) => commonness(b.id, who) - commonness(a.id, who)), ...custom]
}

/** Offered as tags, next to what the person used before. */
export const COMMON_VALUES: Record<string, string[]> = {
  Material: ['Cotton', 'Denim', 'Leather', 'Linen', 'Nylon', 'Polyester', 'Suede', 'Wool'],
  Color: ['Black', 'White', 'Grey', 'Beige', 'Brown', 'Navy', 'Blue', 'Green', 'Olive', 'Red', 'Pink', 'Purple', 'Orange', 'Yellow'],
  Season: ['Spring', 'Summer', 'Fall', 'Winter'],
  Occasion: ['Everyday', 'Work', 'Sport', 'Party', 'Formal', 'Vacation'],
  Pattern: ['Plain', 'Striped', 'Checked', 'Floral', 'Print'],
}

export const DEFAULT_DETAILS = ['Brand', 'Size', 'Material', 'Color', 'Season', 'Occasion', 'Pattern']
/** Holds words that a person made up without a value, such as "gym". */
export const OWN_TAGS = 'Tags'
/** More than one of these can be true at once, such as fall and winter. */
export const holdsMany = (detail: string) => ['Season', 'Occasion', OWN_TAGS].includes(detail)
/** The single values in a detail, so that "Fall, Winter" is found by either. */
export const partsOf = (value: string) => value.split(/,\s+|,$/).map((v) => v.trim()).filter(Boolean)

const UNKNOWN: ClothingType = { id: '', name: 'Other', slot: 'accessories' }
export const findType = (types: ClothingType[], id: string) => types.find((t) => t.id === id) ?? UNKNOWN
export const partOf = (t: ClothingType): Part => SLOTS.find((s) => s.id === t.slot)!.part

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
export const findByName = <T extends { name: string }>(list: T[], name: string) => list.find((x) => same(x.name, name))

/** Default details plus every detail already used on a piece. */
export function detailNames(items: Item[]): string[] {
  const names = [...DEFAULT_DETAILS]
  for (const key of items.flatMap((i) => Object.keys(i.details))) if (!names.some((n) => same(n, key))) names.push(key)
  return names
}

/** Trims details, drops empty ones, and reuses the spelling of a value entered before ("nike" becomes "Nike"). */
export function cleanDetails(details: Record<string, string>, items: Item[]): Record<string, string> {
  const out: Record<string, string> = {}
  const known = detailNames(items)
  const spell = (key: string, text: string) => {
    const before = [...valuesOf(items, key), ...(COMMON_VALUES[key] ?? [])]
    return partsOf(text).map((part) => before.find((v) => same(v, part)) ?? part).filter((v, n, all) => all.findIndex((x) => same(x, v)) === n).join(', ')
  }
  for (const [key, raw] of Object.entries(details)) {
    const value = raw.trim()
    if (value) out[key] = key === 'Size' ? tidySize(value) : spell(key, value)
  }
  // A new detail that was left empty, such as "gym", says something by itself.
  const alone = Object.keys(details).filter((key) => !details[key]!.trim() && !known.some((k) => same(k, key)) && !same(key, OWN_TAGS))
  if (alone.length) out[OWN_TAGS] = spell(OWN_TAGS, [out[OWN_TAGS] ?? '', ...alone].join(', '))
  return out
}

/** Values already used for a detail, most used first. */
export function valuesOf(items: Item[], detail: string): string[] {
  const count = new Map<string, number>()
  for (const i of items) {
    for (const v of partsOf(i.details[detail] ?? '')) count.set(v, (count.get(v) ?? 0) + 1)
  }
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([v]) => v)
}

/** Chosen values by detail name. The key 'Type' holds clothing type ids. */
export type Filters = Record<string, string[]>
export interface Search {
  text: string
  part: Part | 'all'
  filters: Filters
}
export const TYPE_FILTER = 'Type'
export const filterCount = (f: Filters) => Object.values(f).reduce((n, v) => n + v.length, 0)

export function toggleFilter(filters: Filters, key: string, value: string): Filters {
  const now = filters[key] ?? []
  const next = now.includes(value) ? now.filter((v) => v !== value) : [...now, value]
  const { [key]: _old, ...rest } = filters
  return next.length ? { ...rest, [key]: next } : rest
}

/** Values of one detail widen the result (Nike or Zara). Different details narrow it (Nike and cotton). */
export function searchItems(items: Item[], types: ClothingType[], s: Search): Item[] {
  const words = s.text.toLowerCase().split(/\s+/).filter(Boolean)
  return items.filter((i) => {
    const t = findType(types, i.kind)
    if (s.part !== 'all' && partOf(t) !== s.part) return false
    for (const [key, values] of Object.entries(s.filters)) {
      const own = key === TYPE_FILTER ? [i.kind] : partsOf(i.details[key] ?? '')
      if (values.length && !own.some((v) => values.includes(v))) return false
    }
    const hay = searchable([i.name, t.name, PARTS.find((p) => p.id === partOf(t))?.name, ...Object.values(i.details)].join(' '))
    return words.every((w) => hay.includes(w))
  })
}
