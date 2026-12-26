import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { fillColumns } from '../board'

/** Tiles of different heights in columns that end close together. CSS columns fill one after the other instead, which leaves big gaps. */
export function Board({ children }: { children: ReactNode }) {
  const board = useRef<HTMLDivElement>(null)
  const place = useCallback(() => {
    const box = board.current
    if (!box?.clientWidth) return
    const style = getComputedStyle(box)
    const [across, down, least] = ['--across', '--down', '--least'].map((name) => parseFloat(style.getPropertyValue(name))) as [number, number, number]
    const columns = Math.max(2, Math.floor((box.clientWidth + across) / (least + across)))
    const width = (box.clientWidth - across * (columns - 1)) / columns
    const tiles = [...box.children] as HTMLElement[]
    for (const t of tiles) t.style.width = `${width}px`
    const { spots, height } = fillColumns(tiles.map((t) => t.offsetHeight), columns, down)
    tiles.forEach((t, n) => {
      t.style.left = `${spots[n]!.column * (width + across)}px`
      t.style.top = `${spots[n]!.top}px`
    })
    box.style.height = `${height}px`
  }, [])

  useLayoutEffect(place)
  // The window, a photo without a known height or a font can change sizes later.
  useEffect(() => {
    const sizes = new ResizeObserver(place)
    const watch = () => {
      sizes.disconnect()
      for (const e of [board.current!, ...board.current!.children]) sizes.observe(e)
    }
    const tiles = new MutationObserver(watch)
    tiles.observe(board.current!, { childList: true })
    watch()
    return () => {
      sizes.disconnect()
      tiles.disconnect()
    }
  }, [place])

  return <div className="grid masonry" ref={board}>{children}</div>
}
