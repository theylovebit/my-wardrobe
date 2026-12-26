import { type Item, cleanDetails, type ClothingType, findType, type Part, partOf, type Slot } from './wardrobe'
import { readPrice } from './tobuy'

/** What the form for a piece holds while it is being filled in. */
export interface Draft {
  name: string
  part?: Part
  /** Empty until a type is chosen. */
  kind: string
  details: Item['details']
  toBuy: Item['to_buy']
  favorite: boolean
  /** As it was typed. */
  price: string
  /** A type of their own that is being added. */
  newType?: { name: string; slot: Slot }
}

export const draftOf = (item: Item, types: ClothingType[]): Draft => ({
  name: item.name,
  part: item.kind ? partOf(findType(types, item.kind)) : undefined,
  kind: item.kind,
  details: item.details,
  toBuy: item.to_buy,
  favorite: !!item.favorite,
  price: item.to_buy?.price?.toString() ?? '',
})

/** The piece to save. */
export function itemFrom(d: Draft, start: Item, items: Item[], types: ClothingType[]): Item {
  const price = readPrice(d.price)
  if (d.toBuy && d.price.trim() && price === undefined) throw new Error('Write the price as a number, such as 59.90.')
  return {
    ...start,
    name: d.name.trim() || findType(types, d.kind).name,
    kind: d.kind,
    favorite: d.favorite,
    details: cleanDetails(d.details, items.filter((i) => i.id !== start.id)),
    to_buy: d.toBuy && { ...d.toBuy, note: d.toBuy.note.trim(), price },
  }
}
