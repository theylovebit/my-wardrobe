// Draws the app icons and the picture that chats show next to a link to the app.
// Run it with `npm run artwork` after a change here, and commit what it writes to public/.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const HANGER = 'M220 178a38 38 0 1 1 56 33c-14 8-20 16-20 33L118 338c-18 13-9 38 13 38h250c22 0 31-25 13-38L256 244'
const icon = (corner, scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${corner}" fill="#ff8399"/><path transform="translate(256 256) scale(${scale}) translate(-256 -258)" d="${HANGER}" fill="none" stroke="#2b0d15" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/></svg>`

const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' })
const { drawing } = await vite.ssrLoadModule('/src/drawings.ts')
const fonts = (await Promise.all(['outfit', 'figtree'].map(async (f) => {
  const file = await readFile(`node_modules/@fontsource-variable/${f}/files/${f}-latin-wght-normal.woff2`, 'base64')
  return `@font-face { font-family: ${f}; font-weight: 100 900; src: url(data:font/woff2;base64,${file}); }`
}))).join('')

const TILES = [
  [['pullover', 'base', 'yellow', '#4f6a66', 232], ['sneakers', 'shoes', 'white', '#87515d', 190], ['cap', 'head', 'navy', '#716a49', 220]],
  [['bag', 'accessories', 'brown', '#535d87', 180], ['jacket', 'outer', 'denim', '#85604f', 270], ['pants', 'bottom', 'black', '#4f6a66', 260]],
  [['coat', 'outer', 'camel', '#6f5363', 286], ['tee', 'base', 'red', '#4f6a66', 220], ['boots', 'shoes', 'brown', '#535d87', 200]],
]
const preview = `<style>${fonts}
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; overflow: hidden; background: radial-gradient(circle at 78% 45%, #4a3441, #181417 62%); color: #f8eff2; display: flex; align-items: center; }
  .words { width: 560px; padding-left: 76px; flex: none; }
  .words svg { width: 104px; display: block; margin-bottom: 34px; }
  h1 { font: 600 76px/1.02 outfit; letter-spacing: -1px; }
  p { font: 500 31px/1.35 figtree; color: #d3c2ca; margin-top: 22px; }
  .board { display: flex; gap: 20px; transform: rotate(6deg) translate(26px, 0); }
  .board div { display: grid; gap: 20px; align-content: center; }
  .board div:nth-child(2) { transform: translateY(46px); }
  .board span { width: 206px; border-radius: 30px; padding: 24px; display: block; }
  .board span svg { width: 100%; height: 100%; display: block; }
</style>
<div class="words">${icon(120, 1.08)}<h1>My Wardrobe</h1><p>Your pieces, your fits and your next ideas, all in one place.</p></div>
<div class="board">${TILES.map((c) => `<div>${c.map(([kind, slot, color, tile, h]) => `<span style="background:${tile};height:${h}px">${drawing(kind, slot, color)}</span>`).join('')}</div>`).join('')}</div>`

const browser = await chromium.launch()
async function shoot(html, width, height, file) {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.setContent(html)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: `public/${file}`, omitBackground: true })
  await page.close()
}
await mkdir('public', { recursive: true })
await writeFile('public/favicon.svg', icon(120, 1.18))
// Phones cut their own shape out of a full square, so the hanger stays well inside it.
for (const [size, file] of [[180, 'apple-touch-icon.png'], [192, 'icon-192.png'], [512, 'icon-512.png']]) await shoot(`<style>body{margin:0}svg{display:block}</style>${icon(0, 0.92)}`, size, size, file)
await shoot(preview, 1200, 630, 'link-preview.png')
await browser.close()
await vite.close()
