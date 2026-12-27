import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { backupFiles, fileName } from '../src/backup'
import type { Contents } from '../src/data/store'
import { BUILT_IN_TYPES } from '../src/wardrobe'
import { crc32, zip } from '../src/zip'

test('file names work everywhere and never repeat', () => {
  const taken = new Set<string>()
  expect(['Tee', 'tee', 'a/b: "c"?', '..', '  ', 'Größe ☀'].map((n) => fileName(n, taken))).toEqual(['Tee', 'tee 2', 'a b c', 'Untitled', 'Untitled 2', 'Größe ☀'])
})

test('a real program can unpack the zip file', async () => {
  expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  const folder = mkdtempSync(join(tmpdir(), 'zip-'))
  const path = join(folder, 'a.zip')
  writeFileSync(path, new Uint8Array(await (await zip([{ name: 'Größe/tee.txt', body: new Blob(['hello']) }, { name: 'empty', body: new Blob([]) }])).arrayBuffer()))
  const out = execFileSync('python3', ['-c', 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); print(z.testzip(), z.namelist(), z.read(z.namelist()[0]))', path], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf8' } })
  expect(out.trim()).toBe("None ['Größe/tee.txt', 'empty'] b'hello'")
  expect(readFileSync(path).length).toBeGreaterThan(100)
  rmSync(folder, { recursive: true })
})

test('a backup has every picture once, and says which ones are missing', async () => {
  const piece = { kind: 'tee', owned: true, details: { Color: 'Red' } }
  const all: Contents = {
    items: [
      { ...piece, id: '1', name: 'Tee <b>', photo: 'p1', photoUrl: 'blob:secret', source: { photo: 'o1', x: 0, y: 0, w: 1, h: 1 } as never },
      { ...piece, id: '2', name: 'Gone', photo: 'p2' },
      { ...piece, id: '3', name: 'Wish', photo: null, owned: false },
    ],
    types: [], outfits: [{ id: 'f', name: 'Sunday', future: false, pieces: ['1', '2'] }],
    settings: { region: 'EU' }, plans: {}, wears: {}, events: [], profile: { name: 'Sam', about: '', cover: 'me/cover', coverUrl: 'blob:secret' }, ideas: [], collections: [], posts: [],
  }
  const steps: string[] = []
  const { files, missing } = await backupFiles(all, BUILT_IN_TYPES, {
    open: async (path) => {
      if (path === 'p2') throw new Error('offline')
      return new Blob([path], { type: path === 'o1' ? 'image/jpeg' : 'image/webp' })
    },
    openCover: async () => new Blob(['cover'], { type: 'image/jpeg' }),
    draw: async () => new Blob(['fit'], { type: 'image/png' }),
    onStep: (done, count) => steps.push(`${done}/${count}`),
  })
  expect(files.map((f) => f.name)).toEqual(['My wardrobe.html', 'wardrobe.json', 'Pieces/Tee b.webp', 'Original photos/Tee b.jpg', 'Fits/Sunday.png', 'Profile/Cover.jpg'])
  expect(missing).toBe(1)
  expect(steps.at(-1)).toBe('5/5')
  const page = await files[0]!.body.text()
  expect(page).toContain('Tee &#60;b&#62;')
  expect(page).toContain('src="Fits/Sunday.png"')
  const json = await files[1]!.body.text()
  expect(json).not.toContain('blob:')
  expect(JSON.parse(json)).toMatchObject({ pictures: { p1: 'Pieces/Tee b.webp', o1: 'Original photos/Tee b.jpg', p2: '' }, items: [{ name: 'Tee <b>' }, {}, {}] })
})
