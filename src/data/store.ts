import type { Plans } from '../calendar'
import type { Outfit } from '../outfit'
import type { Settings } from '../sizes'
import type { ClothingType, Item, Slot } from '../wardrobe'

/** A new photo to upload, null to remove the photo, undefined to leave it as it is. */
export type PhotoChange = Blob | null | undefined

export interface Profile {
  name: string
  about: string
  photo?: string | null
  /** A link to the picture, made when loading. */
  photoUrl?: string
}
export const NO_PROFILE: Profile = { name: '', about: '' }

export interface Contents {
  items: Item[]
  types: ClothingType[]
  outfits: Outfit[]
  settings: Settings
  plans: Plans
  profile: Profile
}

export interface Store {
  load(): Promise<Contents>
  saveItem(item: Item, photo: PhotoChange): Promise<Item>
  /** Also takes the piece out of every outfit. */
  removeItem(item: Item): Promise<void>
  addType(name: string, slot: Slot): Promise<ClothingType>
  saveOutfit(outfit: Outfit): Promise<void>
  /** Also clears the days it was planned for. */
  removeOutfit(id: string): Promise<void>
  /** Plans an outfit for a day, or clears the day with null. */
  savePlan(day: string, outfitId: string | null): Promise<void>
  setFavorite(outfitId: string, favorite: boolean): Promise<void>
  saveProfile(profile: Profile, photo: PhotoChange): Promise<Profile>
  saveSettings(settings: Settings): Promise<void>
}
