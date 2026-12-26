import type { Answer } from './cutout.worker'

let worker: Worker | undefined
let nextId = 0
const waiting = new Map<number, { ok: (mask: Uint8ClampedArray) => void; fail: (e: Error) => void; onProgress: (share: number) => void }>()

function helper() {
  if (worker) return worker
  worker = new Worker(new URL('./cutout.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }: MessageEvent<Answer>) => {
    if ('share' in data) return waiting.forEach((w) => w.onProgress(data.share))
    const job = waiting.get(data.id)
    waiting.delete(data.id)
    if ('error' in data) job?.fail(new Error(data.error))
    else job?.ok(data.mask)
  }
  worker.onerror = (e) => {
    waiting.forEach((w) => w.fail(new Error(e.message || 'The background remover stopped')))
    waiting.clear()
    worker?.terminate()
    worker = undefined
  }
  return worker
}

/** How likely each pixel is part of the clothes, from 0 to 255. Takes and returns a picture of SIDE by SIDE. */
export function findClothes(pixels: Uint8ClampedArray, onProgress: (share: number) => void): Promise<Uint8ClampedArray> {
  return new Promise((ok, fail) => {
    const id = nextId++
    waiting.set(id, { ok, fail, onProgress })
    helper().postMessage({ id, pixels })
  })
}
