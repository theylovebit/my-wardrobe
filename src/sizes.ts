import { familyOf, isWomens } from './catalog'
import type { Place } from './weather'
import type { Theme } from './theme'
import type { ClothingType } from './wardrobe'

export type Region = 'EU' | 'UK' | 'US'
export type Cut = 'men' | 'women'
export interface Settings {
  theme?: Theme
  region: Region
  /** Which number charts to use. Unset until the person picks one. */
  cut?: Cut
  /** Body measurements and usual sizes, by the ids below. Numbers are centimeters. */
  body?: Record<string, string>
  /** Month and day, like 03-14. Nobody else can see it. */
  birthday?: string
  /** Whether the person was asked to set up a profile, so that it happens once. */
  asked?: boolean
  /** The guides that were read, by the ids of their areas. */
  guides?: string[]
  /** For everything on the to-buy list, in the currency of the region. */
  budget?: number
  /** How many days before an event the first page shows it. */
  remind?: number
  /** The time of the newest post that was opened, for each friend. */
  seen?: Record<string, string>
  /** The city for the weather on the first page. Nobody else can see it. */
  place?: Place
}
export const DEFAULT_SETTINGS: Settings = { region: 'EU' }
export const REGIONS: { id: Region; name: string; adjective: string }[] = [
  { id: 'EU', name: 'Europe', adjective: 'European' },
  { id: 'UK', name: 'UK', adjective: 'UK' },
  { id: 'US', name: 'US', adjective: 'US' },
]
export const CUTS: { id: Cut; name: string }[] = [
  { id: 'men', name: 'Men’s' },
  { id: 'women', name: 'Women’s' },
]

export interface Option {
  /** What is saved. Shoe sizes carry their region, so 43 stays clear after the setting changes. */
  value: string
  label: string
}

export const LETTERS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL']
/** Common charts, letter by letter. Brands differ, so these are a guide. Men's: Hugo Boss. Women's: Vinted. */
export const NUMBERS: Record<Cut, Record<Region, string[]>> = {
  men: {
    EU: ['42', '44', '46', '48', '50', '52', '54', '56'],
    UK: ['32', '34', '36', '38', '40', '42', '44', '46'],
    US: ['32', '34', '36', '38', '40', '42', '44', '46'],
  },
  women: {
    EU: ['32', '34', '36–38', '40–42', '44–46', '48–50', '52–54', '56–58'],
    UK: ['2', '4–6', '8–10', '12–14', '16–18', '20–22', '24–26', '28–30'],
    US: ['0', '2', '4–6', '8–10', '12–14', '16–18', '20–22', '24–26'],
  },
}

const range = (from: number, to: number, step: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => String(from + i * step))
const plain = (values: string[]): Option[] => values.map((v) => ({ value: v, label: v }))
const marked = (mark: string, values: string[]): Option[] => values.map((v) => ({ value: `${mark} ${v}`, label: v }))

const SHOES: Record<Region, Record<Cut | 'any', string[]>> = {
  EU: { men: range(38, 50, 0.5), women: range(35, 43, 0.5), any: range(35, 50, 0.5) },
  UK: { men: range(5, 15, 0.5), women: range(2, 9, 0.5), any: range(2, 15, 0.5) },
  US: { men: range(6, 16, 0.5), women: range(4, 12, 0.5), any: range(4, 16, 0.5) },
}

/** Numbers on trousers that aren't sized in inches. In the UK and the US, men's always are. */
const TROUSERS: Record<Region, Record<Cut | 'any', string[]>> = {
  EU: { men: range(44, 60, 2), women: range(32, 50, 2), any: range(32, 60, 2) },
  UK: { men: [], women: range(4, 22, 2), any: range(4, 22, 2) },
  US: { men: [], women: range(0, 18, 2), any: range(0, 18, 2) },
}

export interface SizeRow {
  title: string
  options: Option[]
  /** Set if these are one half of a size, such as the W32 of W32 L34. */
  half?: 'W' | 'L'
  /** Less common, so it only shows after a tap on "Other". */
  extra?: boolean
}

/** Writes a typed size the way its tag does, such as "m" as "M" and "w32 l34" as "W32 L34". */
export function tidySize(text: string): string {
  const size = text.trim()
  const up = size.toUpperCase()
  const letter = { '2XL': 'XXL', XXXL: '3XL' }[up] ?? up
  if (LETTERS.includes(letter)) return letter
  return /^([WL]\d+\s*)+$/.test(up) || /^(EU|UK|US) ?\d/.test(up) ? up : size
}

const halves = (value: string): string[] => value.match(/\b[WL]\d+\b/g) ?? []
export const isOn = (value: string, option: string, row: SizeRow) => (row.half ? halves(value).includes(option) : value === option)
/** Whether the tags in these rows show all of a size. */
export const covers = (rows: SizeRow[], value: string) => {
  const on = (part: string) => rows.some((r) => r.options.some((o) => o.value === part))
  return on(value) || (halves(value).length > 0 && halves(value).every(on))
}
/** The size after a tap. Waist and length go together, and everything else replaces what was there. */
export function tapSize(value: string, option: string, row: SizeRow): string {
  if (isOn(value, option, row)) return row.half ? halves(value).filter((h) => h !== option).join(' ') : ''
  if (!row.half) return option
  return [...halves(value).filter((h) => h[0] !== row.half), option].sort().reverse().join(' ')
}

/** Also true for a type that the person added, such as "Baggy jeans". */
export const isJeans = (type: ClothingType) => familyOf(type.id) === 'jeans' || /jeans/i.test(type.name)

/** Dresses and blouses come in women's sizes for everyone. Shoes keep the numbers of the person. */
const isWomensSize = (type: ClothingType) => (isWomens(type.id) || type.id === 'romper') && type.slot !== 'shoes'

/** The sizes to choose from, or an empty list for things that rarely have one, such as a bag. */
export function sizeRows(type: ClothingType, { region, cut: own }: Settings): SizeRow[] {
  const womens = isWomensSize(type)
  const cut = own && womens ? 'women' : own
  const numbered = (title: string, extra = true): SizeRow => ({ title: `${region} ${title}`, options: marked(region, TROUSERS[region].women), extra })
  const letters: SizeRow = {
    title: cut ? `Letter, with ${region} number` : 'Letter',
    options: LETTERS.map((v, i) => ({ value: v, label: cut ? `${v} (${NUMBERS[cut][region][i]})` : v })),
  }
  switch (type.slot) {
    case 'base':
    case 'outer':
      return cut === 'women' || womens ? [letters, numbered('number')] : [letters]
    case 'full':
      if (familyOf(type.id) === 'dress') return [numbered('dress size', false), { ...letters, extra: false }]
      return cut === 'men' ? [letters] : [letters, numbered('dress size')]
    case 'bottom': {
      const inches = (title: string, half: 'W' | 'L', sizes: string[], extra: boolean): SizeRow => ({ title, half, extra, options: plain(sizes.map((n) => half + n)) })
      const numbers = TROUSERS[region][cut ?? 'any']
      const trousers: SizeRow[] = numbers.length ? [{ title: `${region} trouser size`, options: marked(region, numbers), extra: true }] : []
      if (['skirt', 'miniskirt'].includes(familyOf(type.id)) && womens) return [letters, numbered('skirt size')]
      if (familyOf(type.id) === 'leggings') return [letters, ...trousers]
      if (isJeans(type))
        return [
          inches('Waist', 'W', range(28, 38, 1), false),
          inches('Length', 'L', range(30, 34, 2), false),
          inches('More waists', 'W', ['26', '27', ...range(39, 42, 1)], true),
          inches('More lengths', 'L', ['28', '36'], true),
          ...trousers,
          { ...letters, extra: true },
        ]
      return [
        letters,
        ...trousers,
        inches('Waist, as on jeans', 'W', range(26, 42, 1), true),
        // Shorts have no length on their label.
        ...(familyOf(type.id) === 'shorts' ? [] : [inches('Length, as on jeans', 'L', range(28, 36, 2), true)]),
      ]
    }
    case 'shoes':
      return [false, true].map((half) => ({
        title: half ? 'Half sizes' : `${region} size`,
        options: marked(region, SHOES[region][(isWomens(type.id) && cut === 'men' ? undefined : cut) ?? 'any'].filter((n) => n.includes('.') === half)),
        extra: half,
      }))
    case 'socks':
      return [{ title: 'EU shoe size', options: marked('EU', ['35–38', '39–42', '43–46', '47–50']) }]
    case 'head':
      return [{ title: 'Size', options: plain(['One size', 'S', 'M', 'L', 'XL']) }]
    case 'accessories':
      if (type.id === 'belt') return [{ title: 'Length in cm', options: range(75, 120, 5).map((v) => ({ value: `${v} cm`, label: v })) }]
      return type.id === 'ring' ? [{ title: 'EU ring size', options: marked('EU', range(46, 70, 2)) }] : []
  }
}

/** Which usual size and which measurement around the body say most about a type. */
const TELLS: Partial<Record<ClothingType['slot'], { usual: string; girth: Girth }>> = {
  base: { usual: 'usualTop', girth: 'chest' },
  outer: { usual: 'usualTop', girth: 'chest' },
  full: { usual: 'usualDress', girth: 'chest' },
  bottom: { usual: 'usualBottom', girth: 'waist' },
  shoes: { usual: 'usualShoe', girth: 'waist' },
}
const usualFor = (type: ClothingType) => ({ ring: 'usualRing', belt: 'usualBelt' })[type.id] ?? (type.slot === 'head' ? 'usualHat' : TELLS[type.slot]?.usual)

/** The sizes that a measured body most likely needs. Between two sizes, it gives both. */
function measured(type: ClothingType, { region, cut: own, body = {} }: Settings): string[] {
  const cut = isWomensSize(type) ? 'women' : own
  const cm = (id: string) => readCm(body[id] ?? '')
  if (type.slot === 'shoes') {
    const foot = cm('foot')
    if (!foot || !cut) return []
    // European sizes count in steps of two thirds of a centimeter, with some room for the toes.
    const eu = (foot + 1.5) * 1.5
    return SHOE_ROWS[cut].filter((r) => Math.abs(Number(r.EU) - eu) <= 0.6).map((r) => `${region} ${r[region]}`)
  }
  const girth = TELLS[type.slot]?.girth
  const out: string[] = []
  if (type.slot === 'bottom') {
    const inches = (id: string) => (cm(id) ?? 0) / 2.54
    const [waist, leg] = [inches('waist'), inches('leg')]
    if (waist) out.push(`W${Math.floor(waist)}`, `W${Math.ceil(waist)}`)
    if (leg) out.push(`L${Math.round(leg / 2) * 2}`)
  }
  if (!girth || !cut) return out
  const girths = (type.slot === 'bottom' ? ['waist', 'hips'] : [girth]) as Girth[]
  // Trousers and skirts have to fit around the hips on a woman, and around the waist on a man.
  const main = type.slot === 'bottom' && cut === 'women' && cm('hips') ? 'hips' : girth
  const around = cm(main)
  if (around) for (const by of [-1.5, 0, 1.5]) out.push(letterFor(cut, main, around + by) ?? '')
  if (cut === 'women') {
    const order: Girth[] = ['chest', 'waist', 'hips']
    const known = (type.slot === 'full' ? order : girths).filter((g) => cm(g))
    const off = (r: (typeof DRESS_ROWS)[number]) => Math.max(...known.map((g) => Math.abs(r.body![order.indexOf(g)]! - cm(g)!)))
    const best = known.length ? DRESS_ROWS.filter((r) => r.body && off(r) <= 6).sort((a, b) => off(a) - off(b))[0] : undefined
    if (best) out.push(`${region} ${best[region]}`)
  }
  return out
}

/** Rows that hold one scale, such as whole and half shoe sizes, or all waists. */
interface Scale {
  title: string
  options: Option[]
  half?: 'W' | 'L'
  extra: boolean
}
const numberIn = (o: Option) => Number.parseFloat(o.value.replace(/^\D+/, ''))
function scalesOf(rows: SizeRow[], type: ClothingType): Scale[] {
  const scales = new Map<string, Scale>()
  for (const r of rows) {
    const key = r.half ?? (type.slot === 'shoes' ? 'shoes' : r.title)
    const s = scales.get(key)
    scales.set(key, { title: s?.title ?? r.title, half: r.half, extra: (s?.extra ?? true) && !!r.extra, options: [...(s?.options ?? []), ...r.options] })
  }
  for (const [key, s] of scales) if (s.half || key === 'shoes') s.options.sort((a, b) => numberIn(a) - numberIn(b))
  return [...scales.values()]
}

/** These sizes with the one before and the one after, because brands differ. Shoes come in halves, so there it is a whole size each way. */
function withNeighbors({ options }: Scale, values: string[], type: ClothingType): Option[] {
  const line = options.filter((o) => o.value !== 'One size')
  const at = values.map((v) => line.findIndex((o) => o.value === v)).filter((n) => n >= 0)
  if (type.slot === 'shoes') return line.filter((o) => at.some((n) => Math.abs(numberIn(o) - numberIn(line[n]!)) <= 1))
  return at.length ? line.filter((_, k) => at.some((n) => Math.abs(k - n) <= 1)) : options.filter((o) => values.includes(o.value))
}

/** A shoe or dress size like "EU 43" in the numbers of the region that is chosen now. */
function inRegion(size: string, type: ClothingType, { region, cut }: Settings): string {
  const [, from, number] = /^(EU|UK|US) (\S+)$/.exec(size) ?? []
  const chart = type.slot === 'shoes' ? SHOE_ROWS[cut ?? 'men'] : type.slot === 'full' ? DRESS_ROWS : []
  const row = from && from !== region && chart.find((r) => r[from as Region] === number)
  return row ? `${region} ${row[region]}` : size
}

/** What someone usually wears, written like the tags of this type. */
function wornSizes(text: string | undefined, type: ClothingType, settings: Settings): string[] {
  const { region } = settings
  const usual = inRegion(tidySize(text ?? ''), type, settings)
  return halves(usual).length ? halves(usual) : usual ? [usual, `${region} ${usual}`] : []
}

/** The sizes to choose from, with the ones that likely fit this person first and all others behind "Other". */
export function sizesFor(type: ClothingType, settings: Settings): SizeRow[] {
  const rows = sizeRows(type, settings)
  const scales = scalesOf(rows, type)
  const worn = wornSizes(settings.body?.[usualFor(type) ?? ''], type, settings)
  const guess = measured(type, settings)
  const pick = (s: Scale, values: string[]) => s.options.filter((o) => values.includes(o.value))
  const usual = scales.map((s) => (pick(s, worn).length ? withNeighbors(s, worn, type) : []))
  const known = usual.some((o) => o.length)
  // Someone who knows their letter still needs the inches on a pair of jeans.
  const enough = known && usual.some((o, n) => o.length && !scales[n]!.extra)
  const hits = scales.flatMap((scale, n) => {
    const likely = pick(scale, guess)
    // Between two sizes, both are there already.
    const options = usual[n]!.length || enough ? usual[n]! : likely.length === 1 ? withNeighbors(scale, guess, type) : likely
    return options.length ? [{ scale, options }] : []
  })
  if (!hits.length) return rows
  const main = hits.some((h) => !h.scale.extra) ? hits.filter((h) => !h.scale.extra || h.options.some((o) => worn.includes(o.value))) : hits
  return [
    ...main.map((h, n): SizeRow => ({ title: h.scale.half ? (h.scale.half === 'W' ? 'Your waist' : 'Your length') : n ? h.scale.title : known ? 'Your usual size, and the ones next to it' : 'Likely your size', options: h.options, half: h.scale.half })),
    // Half of a size, such as W32, still needs the other half.
    ...rows.map((r) => ({ ...r, options: r.options.filter((o) => !main.some((h) => h.options.includes(o))), extra: r.extra || !(r.half && main.some((h) => h.scale.half) && !main.some((h) => h.scale.half === r.half)) })),
  ]
}

/** Whether number charts for men or women change what is shown for this type. */
export const usesCut = (type: ClothingType) => ['base', 'outer', 'full', 'bottom', 'shoes'].includes(type.slot)

/** Shoes, row by row, from Nike's charts. Other brands can be half a size off. */
const shoes = (rows: string): Record<Region, string>[] =>
  rows.split(' ').map((row) => {
    const [EU, UK, US] = row.split('/') as [string, string, string]
    return { EU, UK, US }
  })
export const SHOE_ROWS: Record<Cut, Record<Region, string>[]> = {
  men: shoes('38/5/5.5 38.5/5.5/6 39/6/6.5 40/6/7 40.5/6.5/7.5 41/7/8 42/7.5/8.5 42.5/8/9 43/8.5/9.5 44/9/10 44.5/9.5/10.5 45/10/11 45.5/10.5/11.5 46/11/12 47/11.5/12.5 47.5/12/13 48/12.5/13.5 48.5/13/14 49/13.5/14.5 49.5/14/15 50/14.5/15.5'),
  women: shoes('35.5/2.5/5 36/3/5.5 36.5/3.5/6 37.5/4/6.5 38/4.5/7 38.5/5/7.5 39/5.5/8 40/6/8.5 40.5/6.5/9 41/7/9.5 42/7.5/10 42.5/8/10.5 43/8.5/11 44/9/11.5 44.5/9.5/12'),
}

/** Dresses, row by row, with the body that ASOS makes them for: chest, waist and hips in cm. Larger sizes follow the same steps. */
export const DRESS_ROWS: (Record<Region, string> & { body?: [number, number, number] })[] = [
  { EU: '32', UK: '4', US: '0', body: [78, 60, 83.5] },
  { EU: '34', UK: '6', US: '2', body: [80.5, 62.5, 86] },
  { EU: '36', UK: '8', US: '4', body: [83, 65, 88.5] },
  { EU: '38', UK: '10', US: '6', body: [88, 70, 93.5] },
  { EU: '40', UK: '12', US: '8', body: [93, 75, 98.5] },
  { EU: '42', UK: '14', US: '10', body: [98, 80, 103.5] },
  { EU: '44', UK: '16', US: '12', body: [103, 85, 108.5] },
  { EU: '46', UK: '18', US: '14', body: [110.5, 92.5, 116] },
  { EU: '48', UK: '20', US: '16' },
  { EU: '50', UK: '22', US: '18' },
]

export type Girth = 'chest' | 'waist' | 'hips'
/** Where each letter starts and the next one takes over, in cm around the body. From Nike's charts for tops. */
const BODY: Record<Cut, Record<Girth, number[]>> = {
  men: {
    chest: [72, 80, 89, 95, 104, 112, 123, 136, 147],
    waist: [57, 65, 74, 81, 89, 97, 109, 121, 133],
    hips: [72, 80, 89, 95, 104, 112, 119, 128, 136],
  },
  women: {
    chest: [70, 75, 83, 90, 97, 104, 113, 123],
    waist: [54, 60, 66, 74, 80, 88, 98, 108],
    hips: [78, 84, 90, 98, 104, 112, 119, 127],
  },
}
/** The body a letter is made for, such as "95–104 cm", or nothing where the chart ends. */
export function bodyRange(cut: Cut, girth: Girth, letter: string): string | undefined {
  const i = LETTERS.indexOf(letter)
  const [from, to] = [BODY[cut][girth][i], BODY[cut][girth][i + 1]]
  return from && to ? `${from}–${to} cm` : undefined
}
/** The letter that a measurement falls in. */
export function letterFor(cut: Cut, girth: Girth, cm: number): string | undefined {
  const edges = BODY[cut][girth]
  const i = edges.findIndex((from, n) => cm >= from && cm < (edges[n + 1] ?? -1))
  return LETTERS[i]
}

/** What can be measured, in cm, with the smallest and largest number that a body can have. */
export const MEASURES: { id: string; name: string; how: string; from: number; to: number }[] = [
  { id: 'height', name: 'Height', how: 'Without shoes, standing against a wall', from: 50, to: 260 },
  { id: 'chest', name: 'Chest', how: 'Around the fullest part', from: 40, to: 220 },
  { id: 'waist', name: 'Waist', how: 'Around the narrowest part', from: 35, to: 220 },
  { id: 'hips', name: 'Hips', how: 'Around the fullest part', from: 40, to: 220 },
  { id: 'arm', name: 'Arm length', how: 'From the shoulder to the wrist', from: 20, to: 100 },
  { id: 'leg', name: 'Inside leg', how: 'From the crotch to the ankle', from: 20, to: 120 },
  { id: 'neck', name: 'Neck', how: 'Around the neck, for shirt collars', from: 20, to: 70 },
  { id: 'foot', name: 'Foot length', how: 'From the heel to the longest toe', from: 10, to: 40 },
]

/** The sizes a person usually wears. Each is picked from the sizes of a typical piece. */
export const USUAL: { id: string; name: string; type: ClothingType; more?: boolean }[] = [
  { id: 'usualTop', name: 'Tops and jackets', type: { id: 'pullover', name: '', slot: 'base' } },
  { id: 'usualDress', name: 'Dresses', type: { id: 'dress', name: '', slot: 'full' } },
  { id: 'usualBottom', name: 'Bottoms', type: { id: 'pants', name: '', slot: 'bottom' } },
  { id: 'usualShoe', name: 'Shoes', type: { id: 'sneakers', name: '', slot: 'shoes' } },
  { id: 'usualHat', name: 'Hats', type: { id: 'cap', name: '', slot: 'head' }, more: true },
  { id: 'usualBelt', name: 'Belts', type: { id: 'belt', name: '', slot: 'accessories' }, more: true },
  { id: 'usualRing', name: 'Rings', type: { id: 'ring', name: '', slot: 'accessories' }, more: true },
]
/** A usual size as one of the tags to pick from. Sizes used to be typed, and what is not on any tag gives nothing. */
export function usualSize(text: string | undefined, type: ClothingType, settings: Settings): string {
  const rows = sizeRows(type, settings)
  const size = inRegion(tidySize(text ?? ''), type, settings)
  return [size, `${settings.region} ${size}`].find((v) => size && covers(rows, v)) ?? ''
}

/** Reads "84,5" and "84.5 cm" as 84.5. Gives nothing for what cannot be a length in cm. */
export function readCm(text: string): number | undefined {
  const m = /^(\d{1,3}(?:[.,]\d+)?)\s*(?:cm)?$/i.exec(text.trim())
  const n = m ? Math.round(Number(m[1]!.replace(',', '.')) * 10) / 10 : 0
  return n > 0 && n <= 260 ? n : undefined
}
