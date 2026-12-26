// Finds the clothes in a picture. It runs apart from the page, so the page stays usable meanwhile.
import * as ort from 'onnxruntime-web/wasm'
import engineUrl from '../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url'
import loaderUrl from '../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url'
import modelUrl from './assets/u2netp.onnx?url'

/** Width and height that the model works with. */
export const SIDE = 320
export type Answer = { share: number } | { id: number; mask: Uint8ClampedArray } | { id: number; error: string }

const page = self as unknown as { postMessage: (a: Answer) => void; onmessage: (e: MessageEvent<{ id: number; pixels: Uint8ClampedArray }>) => void }

// Sizes in bytes, because the server may send the files compressed without saying how large they are.
const TOTAL = 12_666_427 + 4_574_861
let got = 0
async function download(url: string): Promise<Uint8Array> {
  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error(`Download failed (${res.status})`)
  const parts: BlobPart[] = []
  const reader = res.body.getReader()
  for (let r = await reader.read(); !r.done; r = await reader.read()) {
    parts.push(r.value as Uint8Array<ArrayBuffer>)
    got += r.value.length
    page.postMessage({ share: Math.min(1, got / TOTAL) })
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer())
}

async function start() {
  got = 0
  const [engine, model] = await Promise.all([download(engineUrl), download(modelUrl)])
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmPaths = { mjs: new URL(loaderUrl, self.location.href).href }
  ort.env.wasm.wasmBinary = engine
  return ort.InferenceSession.create(model, { executionProviders: ['wasm'] })
}
let session: ReturnType<typeof start> | undefined

async function findClothes(pixels: Uint8ClampedArray): Promise<Uint8ClampedArray> {
  session ??= start()
  const model = await session.catch((e) => {
    // The next photo gets a fresh try.
    session = undefined
    throw e
  })
  const n = SIDE * SIDE
  let top = 1
  for (let i = 0; i < n * 4; i++) if (i % 4 !== 3 && pixels[i]! > top) top = pixels[i]!
  const input = new Float32Array(n * 3)
  const mean = [0.485, 0.456, 0.406]
  const spread = [0.229, 0.224, 0.225]
  for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) input[c * n + i] = (pixels[i * 4 + c]! / top - mean[c]!) / spread[c]!

  const out = await model.run({ [model.inputNames[0]!]: new ort.Tensor('float32', input, [1, 3, SIDE, SIDE]) }, [model.outputNames[0]!])
  const found = out[model.outputNames[0]!]!.data as Float32Array
  let low = Infinity
  let high = -Infinity
  for (const v of found) {
    if (v < low) low = v
    if (v > high) high = v
  }
  return Uint8ClampedArray.from(found, (v) => ((v - low) / (high - low || 1)) * 255)
}

page.onmessage = async ({ data: { id, pixels } }) => {
  try {
    page.postMessage({ id, mask: await findClothes(pixels) })
  } catch (e) {
    page.postMessage({ id, error: String(e) })
  }
}
