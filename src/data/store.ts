import type { Plan, Plans } from '../calendar'
import type { Event } from '../events'
import type { Outfit } from '../outfit'
import type { Frame } from '../photo'
import type { PieceFacts, Post, PostPiece } from '../post'
import type { Settings } from '../sizes'
import type { Collection } from '../collections'
import type { ClothingType, Item, Slot } from '../wardrobe'
import type { Wears } from '../worn'

/** A new photo to upload, null to remove the photo, undefined to leave it as it is. */
export type PhotoChange = Blob | null | undefined

export interface NewPhoto {
  picture: Blob
  /** The photo it was cut out of, or where that is stored already. */
  source?: { photo: Blob | string; box: Frame; old?: { photo: string } & Frame }
}

export interface Profile {
  name: string
  about: string
  photo?: string | null
  /** A link to the picture, made when loading. */
  photoUrl?: string
  /** What friends find the person by. Without one, nobody else can see that they are here. */
  username?: string
  /** The copy of the picture that others see. */
  shared?: string | null
  /** Whether everyone who is signed in can see the posts, and not only followers. */
  open?: boolean
  /** One of the app's covers, or the path of an own picture. */
  cover?: string | null
  /** A link to that picture, made when loading. */
  coverUrl?: string
}
export const NO_PROFILE: Profile = { name: '', about: '' }

/** A photo of a whole fit that the person likes. */
export interface Idea {
  id: string
  name: string
  note: string
  photo: string
  /** A link to the photo, made when loading. */
  photoUrl?: string
  favorite?: boolean
}

export interface Contents {
  items: Item[]
  types: ClothingType[]
  outfits: Outfit[]
  settings: Settings
  plans: Plans
  wears: Wears
  events: Event[]
  profile: Profile
  ideas: Idea[]
  collections: Collection[]
  /** The person's own posts, newest first. */
  posts: Post[]
}

export interface Store {
  load(): Promise<Contents>
  /** The copy kept on this device, if there is one. */
  recall(): Promise<Contents | undefined>
  remember(all: Contents): Promise<void>
  /** Without a new photo, the piece keeps the one it has. */
  saveItem(item: Item, photo?: NewPhoto): Promise<Item>
  openPhoto(path: string): Promise<Blob>
  /** Also takes the piece out of every outfit. */
  removeItem(item: Item): Promise<void>
  addType(name: string, slot: Slot): Promise<ClothingType>
  saveOutfit(outfit: Outfit): Promise<void>
  /** Also clears the days it was planned for. */
  removeOutfit(id: string): Promise<void>
  /** Adds a fit to a day, or changes the one that is there already. */
  savePlan(day: string, plan: Plan): Promise<void>
  removePlan(day: string, outfitId: string): Promise<void>
  /** Replaces what was worn on a day. An empty list clears it. */
  saveWorn(day: string, pieces: string[]): Promise<void>
  /** Adds or changes something in the calendar. */
  saveEvent(event: Event): Promise<void>
  /** Its fits stay on their days. */
  removeEvent(id: string): Promise<void>
  /** Keeps a photo that lies behind a fit. */
  addPhoto(photo: Blob): Promise<{ photo: string; photoUrl: string }>
  dropPhoto(path: string): Promise<void>
  setFavorite(outfitId: string, favorite: boolean): Promise<void>
  saveProfile(profile: Profile, photo: PhotoChange): Promise<Profile>
  /** Puts one of the app's covers or an own picture along the top of the profile. This needs a username. */
  saveCover(profile: Profile, cover: string | Blob): Promise<Profile>
  /** Without a photo, the idea keeps the one it has. */
  saveIdea(idea: Idea, photo?: Blob): Promise<Idea>
  removeIdea(idea: Idea): Promise<void>
  /** Adds a collection or renames it. What is in it changes with `collect`. */
  saveCollection(collection: Collection): Promise<void>
  /** What was in it stays. */
  removeCollection(id: string): Promise<void>
  /** Puts pieces or ideas into a collection, or takes them out. */
  collect(collection: Collection, members: string[], on: boolean): Promise<void>
  /** Shows a fit to others, with a picture made for them. */
  addPost(post: Omit<Post, 'photo'>, picture: Blob): Promise<Post>
  /** Asks others which of two fits is better. `pieces` says what is in them. */
  addQuestion(name: string, names: [string, string], pictures: [Blob, Blob], pieces: [PostPiece[], PieceFacts[]]): Promise<Post>
  /** Changes a post with a new picture. Hearts and saves stay, and toTop makes it the newest one. */
  updatePost(post: Post, picture: Blob, toTop: boolean): Promise<Post>
  removePost(post: Post): Promise<void>
  /** Keeps a post at the top of the profile, or lets it go. */
  pinPost(id: string, on: boolean): Promise<void>
  saveSettings(settings: Settings): Promise<void>
}
