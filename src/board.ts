export interface Spot {
  column: number
  top: number
}
/** Puts each tile in the column that is shortest so far, so the first ones stay at the top and all columns end close together. */
export function fillColumns(heights: number[], columns: number, gap: number): { spots: Spot[]; height: number } {
  const ends = Array<number>(columns).fill(0)
  const spots = heights.map((height) => {
    // Half a pixel of difference is not a shorter column.
    const lowest = Math.min(...ends)
    const column = ends.findIndex((e) => e - lowest < 1)
    const top = ends[column]!
    ends[column] = top + height + gap
    return { column, top }
  })
  return { spots, height: Math.max(0, Math.max(...ends) - gap) }
}
