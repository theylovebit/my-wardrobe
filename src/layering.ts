import { familyOf } from './catalog'
import { fitsSeason, seasonNow } from './style'
import { bottomsOf, topsOf } from './outfit'
import { type ClothingType, findType, type Item } from './wardrobe'

/**
 * What people commonly wear over or under each type, the most common first. It only decides what is offered first, and nothing is ruled out.
 * From layering guides by Levi's, Who What Wear, Hello! Fashion and Fashion Week Online, read in December 2026.
 */
const GOES_WITH: Record<string, string[]> = {
  tee: ['jacket', 'hoodie', 'cardigan', 'shirt', 'pullover', 'blazer', 'coat', 'vest', 'corset'],
  shirt: ['jacket', 'pullover', 'hoodie', 'blazer', 'cardigan', 'vest', 'coat', 'tee', 'tank', 'corset'],
  polo: ['jacket', 'pullover', 'cardigan', 'blazer', 'coat', 'vest', 'hoodie'],
  pullover: ['jacket', 'coat', 'shirt', 'tee', 'blazer', 'cardigan', 'vest', 'polo'],
  hoodie: ['jacket', 'coat', 'vest', 'tee', 'blazer', 'shirt'],
  blouse: ['blazer', 'cardigan', 'jacket', 'corset', 'pullover', 'vest', 'coat', 'tank'],
  tank: ['shirt', 'jacket', 'cardigan', 'blazer', 'hoodie', 'pullover', 'coat', 'blouse'],
  crop: ['jacket', 'shirt', 'cardigan', 'blazer', 'hoodie', 'coat'],
  corset: ['shirt', 'blazer', 'blouse', 'jacket', 'tee', 'cardigan', 'coat'],
  bodysuit: ['blazer', 'jacket', 'cardigan', 'shirt', 'coat', 'pullover'],
  jacket: ['tee', 'hoodie', 'pullover', 'shirt', 'polo', 'tank', 'crop', 'bodysuit', 'blouse', 'corset'],
  coat: ['pullover', 'hoodie', 'blazer', 'shirt', 'cardigan', 'tee', 'blouse', 'polo', 'bodysuit'],
  blazer: ['shirt', 'tee', 'blouse', 'pullover', 'bodysuit', 'corset', 'tank', 'crop', 'polo', 'hoodie'],
  cardigan: ['tee', 'tank', 'blouse', 'shirt', 'crop', 'bodysuit', 'polo', 'corset', 'pullover'],
  vest: ['shirt', 'tee', 'blouse', 'hoodie', 'pullover', 'polo'],
  skirt: ['leggings', 'pants', 'jeans'],
  miniskirt: ['leggings', 'pants', 'jeans'],
  shorts: ['leggings'],
  leggings: ['shorts', 'miniskirt', 'skirt'],
  pants: ['skirt', 'miniskirt'],
  jeans: ['miniskirt', 'skirt'],
  dress: ['jacket', 'cardigan', 'blazer', 'coat', 'tee', 'pullover', 'shirt'],
  overalls: ['tee', 'shirt', 'pullover', 'hoodie', 'tank', 'crop', 'polo', 'blouse', 'bodysuit'],
  jumpsuit: ['blazer', 'jacket', 'cardigan', 'coat'],
}

/** Whether two types are commonly worn over each other. Types that a person added are unknown. */
export function layersWell(one: string, other: string): boolean | undefined {
  const [a, b] = [familyOf(one), familyOf(other)]
  return GOES_WITH[a] && GOES_WITH[b] ? GOES_WITH[a].includes(b) || GOES_WITH[b].includes(a) : undefined
}

/** What the pieces for a part of the fit should go with: the other of two tops or bottoms, or a dress for a top. */
export function partnerOf(pieces: string[], items: Item[], types: ClothingType[], part: 'tops' | 'bottoms', second: boolean): Item | undefined {
  const pair = (part === 'tops' ? topsOf : bottomsOf)(pieces, items, types)
  return pair[second ? 0 : 1] ?? (part === 'tops' && !second ? items.find((i) => pieces.includes(i.id) && findType(types, i.kind).slot === 'full') : undefined)
}

/** Puts what goes well with a piece first, then what is unknown, and the same type again last. */
export function byLayering(options: Item[], partner: Item, now = new Date()): Item[] {
  const list = GOES_WITH[familyOf(partner.kind)] ?? []
  const rank = (i: Item) => {
    const place = list.indexOf(familyOf(i.kind))
    const common = place >= 0 ? place : familyOf(i.kind) === familyOf(partner.kind) ? 60 : layersWell(i.kind, partner.kind) === false ? 40 : 20
    return common + (fitsSeason(i, seasonNow(now)) ? 0 : 5)
  }
  return [...options].sort((a, b) => rank(a) - rank(b))
}

/** Whether the first of some sorted pieces is a common match, so that it is worth saying. */
export const hasMatch = (sorted: Item[], partner: Item) => !!sorted[0] && !!GOES_WITH[familyOf(partner.kind)]?.includes(familyOf(sorted[0].kind))
