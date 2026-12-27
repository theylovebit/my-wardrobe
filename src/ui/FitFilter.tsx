import { useMemo, useState } from 'react'
import type { Outfit } from '../outfit'
import { FIT_TAGS, tagsOf, withTags } from '../tags'
import type { ClothingType, Item } from '../wardrobe'
import { Chip } from './bits'

/** Filters fits by season and occasion, and by whether they are a favorite. Only what some fit has can be picked. */
export function useFitFilter(fits: Outfit[], items: Item[], types: ClothingType[]) {
  const [wanted, setPicked] = useState<string[]>([])
  const [liked, setLiked] = useState(false)
  const anyLiked = fits.some((o) => o.favorite)
  const options = useMemo(() => {
    const used = new Set(fits.flatMap((o) => tagsOf(o, items, types)))
    return FIT_TAGS.filter((t) => used.has(t))
  }, [fits, items, types])
  // A tag that the last fit with it has lost filters nothing any more.
  const picked = wanted.filter((t) => options.includes(t))
  const shown = withTags(fits, items, types, picked)
  return { shown: liked && anyLiked ? shown.filter((o) => o.favorite) : shown, options, picked, setPicked, liked: liked && anyLiked, setLiked, anyLiked }
}

export function FitFilter({ options, picked, setPicked, liked, setLiked, anyLiked }: Omit<ReturnType<typeof useFitFilter>, 'shown'>) {
  const tags = options.length > 1 ? options : []
  if (!tags.length && !anyLiked) return null
  return (
    <div className="row" role="group" aria-label="Filter your fits">
      <Chip on={!picked.length && !liked} onClick={() => { setPicked([]); setLiked(false) }}>All</Chip>
      {anyLiked && <Chip on={liked} onClick={() => setLiked(!liked)}>Favorites</Chip>}
      {tags.map((t) => <Chip key={t} on={picked.includes(t)} onClick={() => setPicked(picked.includes(t) ? picked.filter((p) => p !== t) : [...picked, t])}>{t}</Chip>)}
    </div>
  )
}

/** Chips for the seasons and occasions of one fit. */
export function TagPicker({ title, all, value, onChange }: { title: string; all: string[]; value: string[]; onChange: (tags: string[]) => void }) {
  return (
    <div className="tags" role="group" aria-label={title}>
      <b>{title}</b>
      <div className="wrap">
        {all.map((t) => <Chip key={t} on={value.includes(t)} onClick={() => onChange(value.includes(t) ? value.filter((v) => v !== t) : [...value, t])}>{t}</Chip>)}
      </div>
    </div>
  )
}
