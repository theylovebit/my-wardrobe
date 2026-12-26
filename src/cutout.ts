import { removeBackground as remove } from '@imgly/background-removal'

/** Set only by tests, which serve the model themselves. */
const publicPath = import.meta.env.VITE_CUTOUT_PATH as string | undefined

/** Downloads the model the first time (about 40 MB), then works from the browser's cache. */
export function removeBackground(photo: Blob, onProgress: (share: number) => void): Promise<Blob> {
  const files = new Map<string, [number, number]>()
  return remove(photo, {
    ...(publicPath && { publicPath }),
    model: 'isnet_quint8',
    output: { format: 'image/png' },
    progress: (key, current, total) => {
      if (!key.startsWith('fetch')) return
      files.set(key, [current, total])
      const [got, all] = [...files.values()].reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0])
      onProgress(all ? got / all : 0)
    },
  })
}
