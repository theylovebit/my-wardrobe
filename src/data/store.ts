import type { Outfit } from '../outfit'
import type { Settings } from '../sizes'
import type { ClothingType, Item, Slot } from '../wardrobe'

/** A new photo to upload, null to remove the photo, undefined to leave it as it is. */
export type PhotoChange = Blob | null | undefined

export interface Contents {
  items: Item[]
  types: ClothingType[]
  outfits: Outfit[]
  settings: Settings
}

export interface Store {
  load(): Promise<Contents>
  saveItem(item: Item, photo: PhotoChange): Promise<Item>
  /** Also takes the piece out of every outfit. */
  removeItem(item: Item): Promise<void>
  addType(name: string, slot: Slot): Promise<ClothingType>
  saveOutfit(outfit: Outfit): Promise<void>
  removeOutfit(id: string): Promise<void>
  saveSettings(settings: Settings): Promise<void>
}
