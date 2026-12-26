import { Chip } from './bits'

/** Names to tap. They make way for a name that the person typed. */
export function NameIdeas({ names, value, onPick }: { names: string[]; value: string; onPick: (name: string) => void }) {
  if (!names.length || (value.trim() && !names.includes(value))) return null
  return (
    <div className="wrap" role="group" aria-label="Name suggestions">
      {names.map((n) => <Chip key={n} on={n === value} onClick={() => onPick(n === value ? '' : n)}>{n}</Chip>)}
    </div>
  )
}
