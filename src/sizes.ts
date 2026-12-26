import type { ClothingType } from './wardrobe'

export type Region = 'EU' | 'UK' | 'US'
export type Cut = 'men' | 'women'
export interface Settings {
  region: Region
  /** Which number charts to use. Unset until the person picks one. */
  cut?: Cut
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

const LETTERS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL']
/** Common charts, letter by letter. Brands differ, so these are a guide. Men's: Hugo Boss. Women's: Vinted. */
const NUMBERS: Record<Cut, Record<Region, string[]>> = {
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

export interface SizeRow {
  title: string
  options: Option[]
}

/** The sizes to choose from, or an empty list for things that rarely have one, such as a bag. */
export function sizeRows(type: ClothingType, { region, cut }: Settings): SizeRow[] {
  switch (type.slot) {
    case 'base':
    case 'outer':
    case 'bottom': {
      const letters = LETTERS.map((v, i) => ({ value: v, label: cut ? `${v} (${NUMBERS[cut][region][i]})` : v }))
      const rows = [{ title: cut ? `Letter, with ${region} number` : 'Letter', options: letters }]
      return type.slot === 'bottom' ? [...rows, { title: 'Waist in inches, as on jeans', options: range(26, 42, 1).map((w) => ({ value: `W${w}`, label: `W${w}` })) }] : rows
    }
    case 'shoes':
      return [{ title: `${region} size`, options: marked(region, SHOES[region][cut ?? 'any']) }]
    case 'socks':
      return [{ title: 'EU shoe size', options: marked('EU', ['35–38', '39–42', '43–46', '47–50']) }]
    case 'head':
      return type.id === 'glasses' || type.id === 'scarf' ? [] : [{ title: 'Size', options: plain(['One size', 'S', 'M', 'L', 'XL']) }]
    case 'accessories':
      if (type.id === 'belt') return [{ title: 'Length in cm', options: range(75, 120, 5).map((v) => ({ value: `${v} cm`, label: v })) }]
      return type.id === 'ring' ? [{ title: 'EU ring size', options: marked('EU', range(46, 70, 2)) }] : []
  }
}

/** Whether number charts for men or women change what is shown for this type. */
export const usesCut = (type: ClothingType) => ['base', 'outer', 'bottom', 'shoes'].includes(type.slot)
