import type { ClothingType, Item, Slot } from '../wardrobe'

/** A new photo to upload, null to remove the photo, undefined to leave it as it is. */
export type PhotoChange = Blob | null | undefined

export interface Store {
  load(): Promise<{ items: Item[]; types: ClothingType[] }>
  saveItem(item: Item, photo: PhotoChange): Promise<Item>
  removeItem(item: Item): Promise<void>
  addType(name: string, slot: Slot): Promise<ClothingType>
}
