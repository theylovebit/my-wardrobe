import { useMemo, useState } from 'react'
import type { Outfit } from '../outfit'
import { FIT_TAGS, tagsOf, withTags } from '../tags'
import type { ClothingType, Item } from '../wardrobe'
import { Chip } from './bits'

/** Filters fits by season and occasion. Only tags that some fit has can be picked. */
export function useFitFilter(fits: Outfit[], items: Item[], types: ClothingType[]) {
  const [wanted, setPicked] = useState<string[]>([])
  const options = useMemo(() => {
    const used = new Set(fits.flatMap((o) => tagsOf(o, items, types)))
    return FIT_TAGS.filter((t) => used.has(t))
  }, [fits, items, types])
  // A tag that the last fit with it has lost filters nothing any more.
  const picked = wanted.filter((t) => options.includes(t))
  return { shown: withTags(fits, items, types, picked), options, picked, setPicked }
}

export function FitFilter({ options, picked, setPicked }: Pick<ReturnType<typeof useFitFilter>, 'options' | 'picked' | 'setPicked'>) {
  if (options.length < 2) return null
  return (
    <div className="row" role="group" aria-label="Filter by season or occasion">
      <Chip on={!picked.length} onClick={() => setPicked([])}>Any</Chip>
      {options.map((t) => <Chip key={t} on={picked.includes(t)} onClick={() => setPicked(picked.includes(t) ? picked.filter((p) => p !== t) : [...picked, t])}>{t}</Chip>)}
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
