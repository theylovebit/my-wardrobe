export interface ZipEntry {
  name: string
  body: Blob
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n
})
export function crc32(bytes: Uint8Array): number {
  let c = ~0
  for (const b of bytes) c = TABLE[(c ^ b) & 255]! ^ (c >>> 8)
  return ~c >>> 0
}

/** Numbers of two or four bytes, written one after the other. */
function header(...fields: [size: 2 | 4, value: number][]): Uint8Array<ArrayBuffer> {
  const view = new DataView(new ArrayBuffer(fields.reduce((n, [size]) => n + size, 0)))
  let at = 0
  for (const [size, value] of fields) {
    if (size === 2) view.setUint16(at, value, true)
    else view.setUint32(at, value, true)
    at += size
  }
  return new Uint8Array(view.buffer)
}

/** Files in one zip file. They are stored as they are, because photos don't get smaller by packing them. */
export async function zip(entries: ZipEntry[], now = new Date()): Promise<Blob> {
  const day = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
  const parts: BlobPart[] = []
  const index: BlobPart[] = []
  let at = 0
  let indexSize = 0
  for (const { name, body } of entries) {
    const title = new TextEncoder().encode(name)
    const crc = crc32(new Uint8Array(await body.arrayBuffer()))
    // 0x0800 says that the name is UTF-8.
    const shared: [2 | 4, number][] = [[2, 20], [2, 0x0800], [2, 0], [2, time], [2, day], [4, crc], [4, body.size], [4, body.size], [2, title.length], [2, 0]]
    parts.push(header([4, 0x04034b50], ...shared), title, body)
    const line = header([4, 0x02014b50], [2, 20], ...shared, [2, 0], [2, 0], [2, 0], [4, 0], [4, at])
    index.push(line, title)
    indexSize += line.length + title.length
    at += 30 + title.length + body.size
  }
  if (at + indexSize > 0xffffffff || entries.length > 0xffff) throw new Error('This is too much for one file.')
  return new Blob([...parts, ...index, header([4, 0x06054b50], [2, 0], [2, 0], [2, entries.length], [2, entries.length], [4, indexSize], [4, at], [2, 0])], { type: 'application/zip' })
}
