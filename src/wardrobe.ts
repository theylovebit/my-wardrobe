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
  bought?: { on: string; price?: number } | null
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

const type = (id: string, name: string, slot: Slot): ClothingType => ({ id, name, slot })
export const BUILT_IN_TYPES: ClothingType[] = [
  type('cap', 'Hat or cap', 'head'),
  type('beanie', 'Beanie', 'head'),
  type('tee', 'T-shirt', 'base'),
  type('shirt', 'Shirt', 'base'),
  type('polo', 'Polo', 'base'),
  type('pullover', 'Pullover', 'base'),
  type('hoodie', 'Hoodie', 'base'),
  type('blouse', 'Blouse', 'base'),
  type('tank', 'Tank top', 'base'),
  type('crop', 'Crop top', 'base'),
  type('corset', 'Corset', 'base'),
  type('bodysuit', 'Bodysuit', 'base'),
  type('jacket', 'Jacket', 'outer'),
  type('coat', 'Coat', 'outer'),
  type('blazer', 'Blazer', 'outer'),
  type('cardigan', 'Cardigan', 'outer'),
  type('vest', 'Vest', 'outer'),
  type('dress', 'Dress', 'full'),
  type('jumpsuit', 'Jumpsuit', 'full'),
  type('romper', 'Romper', 'full'),
  type('overalls', 'Overalls', 'full'),
  type('set', 'Matching set', 'full'),
  type('swimsuit', 'Swimsuit', 'full'),
  type('pants', 'Pants', 'bottom'),
  type('jeans', 'Jeans', 'bottom'),
  type('shorts', 'Shorts', 'bottom'),
  type('skirt', 'Skirt', 'bottom'),
  type('miniskirt', 'Mini skirt', 'bottom'),
  type('leggings', 'Leggings', 'bottom'),
  type('sneakers', 'Sneakers', 'shoes'),
  type('boots', 'Boots', 'shoes'),
  type('clogs', 'Crocs or slippers', 'shoes'),
  type('heels', 'Heels', 'shoes'),
  type('sandals', 'Sandals', 'shoes'),
  type('flats', 'Flats', 'shoes'),
  type('loafers', 'Loafers', 'shoes'),
  type('socks', 'Socks', 'socks'),
  type('watch', 'Watch', 'accessories'),
  type('ring', 'Ring', 'accessories'),
  type('necklace', 'Necklace', 'accessories'),
  type('belt', 'Belt', 'accessories'),
  type('keychain', 'Keychain', 'accessories'),
  type('bag', 'Bag', 'accessories'),
  type('handbag', 'Handbag', 'accessories'),
  type('shoulderbag', 'Shoulder bag', 'accessories'),
  type('backpack', 'Backpack', 'accessories'),
  type('earrings', 'Earrings', 'accessories'),
  type('headphones', 'Headphones', 'accessories'),
  type('bracelet', 'Bracelet', 'accessories'),
  type('pin', 'Brooch or pin', 'accessories'),
  type('wallet', 'Wallet', 'accessories'),
  type('gloves', 'Gloves', 'accessories'),
  type('tie', 'Tie', 'accessories'),
  type('glasses', 'Glasses', 'accessories'),
  type('scarf', 'Scarf', 'accessories'),
]

/** Accessories are many different things, so they are shown in small groups. */
const GROUPS: { name: string; types: string[] }[] = [
  { name: 'Jewelry and watches', types: ['watch', 'ring', 'necklace', 'earrings', 'bracelet', 'pin'] },
  { name: 'Glasses and headphones', types: ['glasses', 'headphones'] },
  { name: 'Bags and small things', types: ['bag', 'handbag', 'shoulderbag', 'backpack', 'wallet', 'keychain'] },
  { name: 'Belts, scarves and gloves', types: ['belt', 'tie', 'scarf', 'gloves'] },
]
/** The types of one area, in groups if there are many different ones. Types that a person added come last. */
export function groupsOf(part: Part, types: ClothingType[]): { name: string; types: ClothingType[] }[] {
  const all = types.filter((t) => partOf(t) === part)
  if (part !== 'accessories') return [{ name: '', types: all }]
  return [
    ...GROUPS.map((g) => ({ name: g.name, types: all.filter((t) => g.types.includes(t.id)) })),
    { name: 'Your own', types: all.filter((t) => !GROUPS.some((g) => g.types.includes(t.id))) },
  ].filter((g) => g.types.length)
}

/** What comes first in each area for women's sizes. Everyone can choose every type. */
const WOMENS_FIRST = ['blouse', 'crop', 'tank', 'tee', 'corset', 'bodysuit', 'jacket', 'blazer', 'cardigan', 'coat', 'jeans', 'skirt', 'miniskirt', 'pants', 'leggings', 'heels', 'sneakers', 'flats', 'sandals', 'boots', 'handbag', 'shoulderbag', 'earrings', 'necklace']

/** The built-in types and those that the person added, in the order to show them. */
export function allTypes(custom: ClothingType[], womens: boolean): ClothingType[] {
  // Some types became built in after people had already added them, and theirs stays.
  const builtIn = BUILT_IN_TYPES.filter((t) => !findByName(custom, t.name))
  const place = (t: ClothingType) => (WOMENS_FIRST.indexOf(t.id) + 1 || Infinity)
  return [...(womens ? builtIn.sort((a, b) => place(a) - place(b) || 0) : builtIn), ...custom]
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
    const hay = [i.name, t.name, PARTS.find((p) => p.id === partOf(t))?.name, ...Object.values(i.details)].join(' ').toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}
