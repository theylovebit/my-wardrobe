import { expect, type Page, test } from '@playwright/test'

const card = (page: Page, name: string) => page.locator('.card', { hasText: name })
/** Opens the three dots of a card, or of the open sheet, and picks something there. */
async function menu(at: ReturnType<Page['locator']>, name: string) {
  await at.getByRole('button', { name: 'More options' }).click()
  await at.getByRole('group', { name: 'Options' }).getByRole('button', { name, exact: true }).click()
}

/** A red square on a see-through ground, like a cut-out shop picture. */
const cutOutPicture = (page: Page, sleeves = false) =>
  page.evaluate((sleeves) => {
    const c = document.createElement('canvas')
    c.width = c.height = 200
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#d8412f'
    ctx.fillRect(50, 50, 100, 60)
    if (sleeves) ctx.fillRect(20, 50, 160, 25)
    return c.toDataURL('image/png').split(',')[1]!
  }, sleeves)

const AREA: Record<string, string> = { 'T-shirt': 'Tops', Jacket: 'Jackets', Pants: 'Bottoms', Jeans: 'Bottoms', Chinos: 'Bottoms', Coat: 'Jackets', Sneakers: 'Shoes', Boots: 'Shoes', Socks: 'Shoes', Beanie: 'Head', Cardigan: 'Jackets', Blazer: 'Jackets', Dress: 'Full body', Watch: 'Accessories', Skirt: 'Bottoms', Leggings: 'Bottoms' }
async function choose(page: Page, type: string) {
  await page.getByRole('group', { name: 'Where does it go?' }).getByRole('button', { name: AREA[type]! }).click()
  const types = page.getByRole('group', { name: 'What is it?' })
  const tag = types.getByRole('button', { name: type, exact: true })
  if (!(await tag.count())) await types.getByRole('button', { name: 'Show all types' }).click()
  await tag.click()
}
/** Taps a tag if it is offered, and types the value otherwise. */
async function setDetail(page: Page, name: string, value: string) {
  const group = page.getByRole('group', { name, exact: true })
  if (!(await group.count())) await page.getByRole('button', { name: `+ ${name}` }).click()
  const tag = group.getByRole('button', { name: value, exact: true })
  if (await tag.count()) return tag.click()
  if (!(await group.getByRole('textbox').count())) await group.getByRole('button', { name: 'Other…' }).click()
  await group.getByRole('textbox').fill(value)
}

async function add(page: Page, name: string, type: string, details: Record<string, string> = {}) {
  await page.getByRole('button', { name: 'Add piece' }).click()
  await choose(page, type)
  await page.getByLabel('Name', { exact: true }).fill(name)
  for (const [k, v] of Object.entries(details)) await setDetail(page, k, v)
  await page.getByRole('button', { name: 'Add to wardrobe' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test.beforeEach(async ({ page }) => {
  await page.goto('#wardrobe')
  await expect(page.getByText('Your wardrobe is empty')).toBeVisible()
})

/** A sheet that just closed still takes back its step in the history, which would cancel a reload or a change of page. */
const settled = (page: Page) => page.waitForFunction(() => !history.state?.sheet || document.querySelector('dialog[open]'))
async function reload(page: Page) {
  await settled(page)
  await page.reload()
}

async function sortBy(page: Page, name: string) {
  await page.getByRole('button', { name: /^Sort by/ }).click()
  await page.getByRole('group', { name: 'Options' }).getByRole('button', { name, exact: true }).click()
}

test('add, filter, edit and remove clothes', async ({ page }) => {
  await add(page, 'Swoosh tee', 'T-shirt', { Brand: 'Nike', Material: 'Cotton' })
  await add(page, 'Plain tee', 'T-shirt', { Brand: 'Uniqlo', Material: 'cotton' })
  await add(page, 'Winter hat', 'Beanie', { Brand: 'nike', Material: 'Wool' })

  await page.getByRole('button', { name: 'Filter', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'T-shirt' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Nike' }).click()
  await page.getByRole('button', { name: 'Show 1 piece' }).click()
  await expect(page.locator('.card')).toHaveText([/Swoosh tee/])
  await page.getByRole('button', { name: 'Clear', exact: true }).click()

  await card(page, 'Plain tee').click()
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Blue tee')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await reload(page)
  await expect(card(page, 'Blue tee')).toBeVisible()

  await menu(card(page, 'Winter hat'), 'Delete')
  await page.getByRole('button', { name: 'Delete for good' }).click()
  await expect(page.locator('.card')).toHaveCount(2)
})

test('add your own type and your own detail', async ({ page }) => {
  await page.getByRole('button', { name: 'Add piece' }).click()
  await page.getByRole('button', { name: 'Jackets', exact: true }).last().click()
  await page.getByRole('button', { name: '+ New type' }).click()
  await page.getByLabel('Name of the new type').fill('Cardigan')
  await page.getByRole('button', { name: 'Add this type' }).click()
  await page.getByRole('button', { name: '+ Your own' }).click()
  await page.getByLabel('Your own detail or tag').fill('Fit')
  await page.getByRole('button', { name: 'Add it' }).click()
  await setDetail(page, 'Fit', 'Loose')
  await page.getByRole('button', { name: 'Add to wardrobe' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // The step that the sheet had in the browser history is undone first.
  await expect.poll(() => page.evaluate(() => history.state?.sheet)).toBeFalsy()
  await reload(page)
  await add(page, 'Second one', 'Cardigan', { Fit: 'Slim' })
  await expect(page.locator('.card')).toHaveCount(2)
})

test('a photo is trimmed and kept', async ({ page }) => {
  const buffer = Buffer.from(await cutOutPicture(page), 'base64')
  await page.getByRole('button', { name: 'Add piece' }).click()
  await choose(page, 'T-shirt')
  await page.locator('input[type=file]').first().setInputFiles({ name: 'red.png', mimeType: 'image/png', buffer })
  await expect(page.getByRole('button', { name: 'Cut out' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Add to wardrobe' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await reload(page)
  const img = page.locator('.card img')
  await expect(img).toBeVisible()
  expect(await img.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([100, 60])

  // In a fit, a photo must stay inside its place in the preview.
  await page.getByRole('button', { name: 'New fit' }).click()
  await page.getByRole('button', { name: 'Top', exact: true }).click()
  await page.locator('.pick', { hasText: 'T-shirt' }).click()
  const outer = (await page.locator('.stage').boundingBox())!
  const inner = (await page.locator('.stage img').boundingBox())!
  expect(inner.width).toBeLessThan(outer.width)
  expect(inner.y + inner.height).toBeLessThan(outer.y + outer.height)
})

test('light mode is remembered and nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await add(page, 'A piece with quite a long name that has to wrap', 'Jacket', { Brand: 'Levi’s', Size: 'M' })
  await page.getByRole('button', { name: 'Profile' }).click()
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Light', exact: true }).click()
  await reload(page)
  await expect(page.locator('html')).toHaveAttribute('data-look', 'light')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})

test('build a fit with layers and socks, then edit, copy and delete it', async ({ page }) => {
  for (const [name, type] of [['White tee', 'T-shirt'], ['Denim jacket', 'Jacket'], ['Blue jeans', 'Pants'], ['Red sneakers', 'Sneakers'], ['White socks', 'Socks']] as const) await add(page, name, type)
  const flat = (names: string) => page.getByLabel(`Outfit: ${names}`, { exact: true })
  const pick = (name: string) => page.locator('.pick', { hasText: name }).click()
  const button = (name: string) => page.getByRole('button', { name, exact: true })

  await button('New fit').click()
  await button('Choose top').click()
  await pick('White tee')
  await button('+ Second piece').click()
  await pick('Denim jacket')
  await button('Hide jacket').click()
  await expect(flat('White tee')).toBeVisible()
  await button('Show jacket').click()
  await expect(flat('White tee, Denim jacket')).toBeVisible()
  // Tapping a piece on the picture opens its part, in any order.
  await button('Choose shoes').click()
  await button('Change Denim jacket').click()
  await expect(button('Second piece')).toHaveAttribute('aria-pressed', 'true')
  await button('Choose bottoms').click()
  await pick('Blue jeans')
  await button('Choose shoes').click()
  await pick('Red sneakers')

  // The phone's back button must not lose the fit.
  await page.goBack()
  await button('New fit').click()
  await button('Shoes').first().click()
  await button('Socks').click()
  await pick('White socks')
  const all = 'Blue jeans, White tee, Denim jacket, Red sneakers, White socks'
  await expect(flat(all)).toBeVisible()
  await button('Name and save').click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Weekend')
  await button('Save fit').click()
  await expect(card(page, 'Weekend')).toBeVisible()

  await reload(page)
  await menu(card(page, 'Weekend'), 'Copy')
  await expect(page.locator('.card')).toHaveCount(2)
  await card(page, 'Weekend copy').click()
  await button('Edit').click()
  await button('Top').click()
  await expect(page.locator('.pick', { hasText: 'Denim jacket' })).toHaveCount(0)
  await pick('White tee')
  await button('Name and save').click()
  await page.getByRole('textbox', { name: 'Name' }).fill('No tee')
  await button('Save fit').click()
  await card(page, 'No tee').click()
  await expect(page.getByRole('dialog').getByRole('group', { name: /^Outfit/ })).toHaveAccessibleName('Outfit: Blue jeans, Denim jacket, Red sneakers, White socks')
  await menu(page.getByRole('dialog'), 'Delete')
  await button('Delete for good').click()
  await expect(page.locator('.card')).toHaveCount(1)

  // Removing a piece says which fits it comes out of.
  await button('Wardrobe').click()
  await card(page, 'White tee').click()
  await menu(page.getByRole('dialog'), 'Delete')
  await expect(page.getByText('It also comes out of: Weekend.')).toBeVisible()
  // Escape and the back button close the menu, and not the sheet below it.
  await page.keyboard.press('Escape')
  await expect(page.getByRole('group', { name: 'Options' })).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => history.state?.sheet)).toBeTruthy()
  await page.getByRole('dialog').getByRole('button', { name: 'More options' }).click()
  await page.goBack()
  await expect(page.getByRole('group', { name: 'Options' })).toHaveCount(0)
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('keep a to-buy list and move what is bought to the wardrobe', async ({ page }) => {
  const row = (name: string) => page.locator('.wish', { hasText: name })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const tick = (name: string) => page.getByRole('checkbox', { name: `Bought ${name}` })
  const save = async (name: string) => {
    await button(name).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }

  await button('To buy').click()
  await button('Add to list').click()
  await choose(page, 'Jacket')
  await page.getByLabel('Name', { exact: true }).fill('Rain jacket')
  await button('One more').click()
  await page.getByLabel('Note or link').fill('For autumn https://shop.example/jacket')
  await page.getByLabel('Price for one').fill('cheap')
  await page.getByRole('dialog').getByRole('button', { name: 'Add to list' }).click()
  await expect(page.getByRole('alert')).toContainText('Write the price as a number')
  await page.getByLabel('Price for one').fill('59,90')
  await page.getByRole('dialog').getByRole('button', { name: 'Add to list' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button('Add to list').click()
  await choose(page, 'Boots')
  await page.getByLabel('Name', { exact: true }).fill('Black boots')
  const picture = Buffer.from(await cutOutPicture(page), 'base64')
  await page.locator('input[type=file]').first().setInputFiles({ name: 'boots.png', mimeType: 'image/png', buffer: picture })
  await expect(button('Cut out')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Add to list' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await expect(page.getByText('3 pieces to go')).toBeVisible()
  await expect(row('Rain jacket')).toContainText(/€59.90 each.*2 to buy.*For autumn/)
  const budget = page.getByRole('region', { name: 'Budget' })
  await expect(budget).toContainText('€119.80')
  await expect(budget).toContainText('plus 1 without a price')
  await button('Set a budget').click()
  await page.getByLabel('For everything on your list').fill('100')
  await save('Save budget')
  await expect(budget).toContainText('€19.80 over your budget')
  await button('Change budget').click()
  await page.getByLabel('For everything on your list').fill('150')
  await save('Save budget')
  await expect(budget).toContainText('€30.20 left in your budget')

  // What is wanted most comes first.
  await expect(page.locator('.board-groups h2')).toHaveText(['Jackets', 'Shoes'])
  await menu(row('Black boots'), 'Want most')
  await expect(page.locator('.board-groups h2')).toHaveText(['Want most', 'Jackets'])
  await expect(row('Rain jacket').getByRole('link')).toHaveAttribute('href', 'https://shop.example/jacket')

  // What is on the list is not in the wardrobe, and cannot be put in a normal fit.
  await button('Wardrobe').click()
  await expect(page.getByText('Your wardrobe is empty')).toBeVisible()
  await button('New fit').click()
  await button('Shoes').first().click()
  await expect(page.getByText('nothing for this yet')).toBeVisible()
  await button('Close').click()
  await button('To buy').click()

  // One of two jackets: the other stays on the list.
  await tick('Rain jacket').click()
  await expect(row('Rain jacket')).toContainText('1 of 2 bought')
  await row('Rain jacket').getByRole('button', { name: 'Move to wardrobe' }).click()
  await setDetail(page, 'Brand', 'Nike')
  await save('Add to wardrobe')
  await expect(page.getByText('Rain jacket is in your wardrobe now.')).toBeVisible()
  await expect(page.getByText('2 pieces to go')).toBeVisible()

  // The last one leaves the list and keeps its picture.
  await tick('Black boots').click()
  await expect(tick('Black boots')).toBeChecked()
  await reload(page)
  await row('Black boots').getByRole('button', { name: 'Move to wardrobe' }).click()
  await save('Add to wardrobe')
  await expect(row('Black boots')).toHaveCount(0)
  await button('Wardrobe').click()
  await expect(page.locator('.card')).toHaveCount(2)
  await expect(card(page, 'Black boots').locator('img')).toBeVisible()

  await button('To buy').click()
  await menu(row('Rain jacket'), 'Take off the list')
  await button('Take it off').click()
  await expect(page.getByText('Nothing to buy')).toBeVisible()

  // What was bought is remembered with its price.
  await page.getByText('Bought before').click()
  await expect(page.getByText('You spent €59.90 on these.')).toBeVisible()
  await expect(page.locator('.bought li')).toHaveCount(2)
})

test('the background is removed while the form stays usable', async ({ page }) => {
  // A dark jumper shape on a light, slightly uneven floor.
  const photo = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 900
    c.height = 1200
    const x = c.getContext('2d')!
    const floor = x.createLinearGradient(0, 0, 900, 1200)
    floor.addColorStop(0, '#e6ddd0')
    floor.addColorStop(1, '#cfc4b4')
    x.fillStyle = floor
    x.fillRect(0, 0, 900, 1200)
    x.fillStyle = '#27457a'
    x.fill(new Path2D('M330 300Q450 370 570 300L690 350 800 640 690 690 640 560V920H260V560L210 690 100 640 210 350Z'))
    return c.toDataURL('image/jpeg', 0.9).split(',')[1]!
  })
  await page.getByRole('button', { name: 'Add piece' }).click()
  await page.locator('input[type=file]').first().setInputFiles({ name: 'jumper.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(photo, 'base64') })
  await choose(page, 'T-shirt')
  await page.getByLabel('Name', { exact: true }).fill('Blue jumper')
  await page.getByRole('button', { name: 'Add to wardrobe' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 12_000 })

  const img = card(page, 'Blue jumper').locator('img')
  await expect(img).toBeVisible()
  const [ratio, corner, middle] = await img.evaluate((i: HTMLImageElement) => {
    const c = document.createElement('canvas')
    c.width = i.naturalWidth
    c.height = i.naturalHeight
    const x = c.getContext('2d')!
    x.drawImage(i, 0, 0)
    const alpha = (a: number, b: number) => x.getImageData(c.width * a, c.height * b, 1, 1).data[3]!
    return [c.width / c.height, alpha(0.02, 0.95), alpha(0.5, 0.5)]
  })
  expect(ratio).toBeGreaterThan(0.95)
  expect(ratio).toBeLessThan(1.3)
  expect(corner).toBe(0)
  expect(middle).toBe(255)
})

test('sizes are tags with numbers from the chosen chart', async ({ page }) => {
  const settings = async () => {
    await page.getByRole('button', { name: 'Profile' }).click()
    await page.getByRole('button', { name: 'Settings' }).click()
  }
  await settings()
  await page.getByRole('button', { name: 'Men’s', exact: true }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Wardrobe', exact: true }).click()
  await page.getByRole('button', { name: 'Add piece' }).click()
  await expect(page.getByRole('button', { name: 'Add to wardrobe' })).toBeDisabled()
  await choose(page, 'Jacket')
  await expect(page.getByRole('group', { name: 'Brand' })).toHaveCount(0)
  const size = page.getByRole('group', { name: 'Size' })
  await size.getByRole('button', { name: 'M (48)' }).click()
  await page.getByRole('button', { name: 'Add to wardrobe' }).click()
  await expect(card(page, 'Jacket')).toContainText('Jacket, M')

  // The region is a setting, and shoes keep the region they were saved with.
  await page.getByRole('button', { name: 'Add piece' }).click()
  await choose(page, 'Jacket')
  await size.getByRole('button', { name: 'M (48)' }).click()
  await choose(page, 'Boots')
  await size.getByRole('button', { name: '43', exact: true }).click()
  await page.getByRole('button', { name: 'Add to wardrobe' }).click()
  await expect(card(page, 'Boots')).toContainText('EU 43')
  await settings()
  await page.getByRole('button', { name: 'US', exact: true }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await reload(page)
  await page.getByRole('button', { name: 'Wardrobe', exact: true }).click()
  await card(page, 'Boots').click()
  await page.getByRole('button', { name: 'Edit' }).click()
  await expect(size.getByRole('button', { name: 'EU 43', exact: true })).toHaveAttribute('aria-pressed', 'true')
  // Half sizes wait behind "Other".
  await expect(size.getByRole('button', { name: '10', exact: true })).toBeVisible()
  await expect(size.getByRole('button', { name: '10.5', exact: true })).toHaveCount(0)
  await size.getByRole('button', { name: 'Other…' }).click()
  await expect(size.getByRole('button', { name: '10.5', exact: true })).toBeVisible()
})

test('a leftover patch of background can be erased, undone and saved', async ({ page }) => {
  // Two dark legs that enclose a white patch, on a see-through ground.
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 300
    c.height = 400
    const x = c.getContext('2d')!
    x.fillStyle = '#222'
    x.fillRect(50, 50, 200, 300)
    x.fillStyle = '#fff'
    x.fillRect(130, 150, 40, 100)
    return c.toDataURL('image/png').split(',')[1]!
  })
  const alpha = (img: ReturnType<Page['locator']>) =>
    img.evaluate((i: HTMLImageElement) => {
      const c = document.createElement('canvas')
      c.width = i.naturalWidth
      c.height = i.naturalHeight
      const x = c.getContext('2d')!
      x.drawImage(i, 0, 0)
      const at = (a: number, b: number) => x.getImageData(Math.floor(c.width * a), Math.floor(c.height * b), 1, 1).data[3]!
      return [at(0.5, 0.5), at(0.2, 0.5)]
    })
  await page.getByRole('button', { name: 'Add piece' }).click()
  await choose(page, 'Pants')
  await page.locator('input[type=file]').first().setInputFiles({ name: 'legs.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  const touchUp = page.getByRole('button', { name: 'Touch up' })
  await touchUp.click()
  await page.getByRole('button', { name: 'Patch', exact: true }).click()
  const big = page.locator('.big img')
  const canvas = page.locator('.window canvas[data-ready]')
  await canvas.click()
  const undo = page.getByRole('button', { name: 'Undo' })
  await undo.click()
  await expect(undo).toBeDisabled()

  // Leaving with changes asks first, also with the back button, and then nothing has changed.
  await canvas.click()
  await expect(undo).toBeEnabled()
  const ask = page.getByRole('dialog', { name: 'Leave without saving?' })
  await page.goBack()
  await expect(ask).toBeVisible()
  await page.getByRole('button', { name: 'Keep editing' }).click()
  await expect(ask).toHaveCount(0)
  await expect(undo).toBeEnabled()
  await page.getByRole('dialog', { name: 'Touch up' }).getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Leave', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect.poll(() => alpha(big)).toEqual([255, 255])
  await expect(page.getByRole('group', { name: 'What is it?' }).getByRole('button', { name: 'Pants', exact: true })).toHaveAttribute('aria-pressed', 'true')

  await touchUp.click()
  await page.getByRole('button', { name: 'Patch', exact: true }).click()
  await canvas.click()
  await expect(undo).toBeEnabled()
  await page.getByRole('button', { name: 'Save photo' }).click()
  await expect.poll(() => alpha(big)).toEqual([0, 255])
  await page.getByRole('button', { name: 'Add to wardrobe' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await reload(page)
  await expect.poll(() => alpha(page.locator('.card img'))).toEqual([0, 255])

  // A photo that was saved before can be cleaned up as well.
  await page.locator('.card').click()
  await page.getByRole('button', { name: 'Edit' }).click()
  await expect(touchUp).toBeVisible()
})

test('plan a future fit, buy what is missing, and move it to outfits', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const nav = (name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true })
  const pick = (name: string) => page.locator('.pick', { hasText: name })
  await add(page, 'Blue jeans', 'Pants')

  await add(page, 'White tee', 'T-shirt')
  await nav('Future pieces').click()
  await button('Add piece').click()
  await choose(page, 'Jacket')
  await page.getByLabel('Name', { exact: true }).fill('Leather jacket')
  await expect(page.getByText('plain white background')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Add piece' }).click()
  await expect(card(page, 'Leather jacket')).toBeVisible()

  // Only pieces that are not owned are offered, and one can be brought in from the wardrobe.
  await button('Future fit').click()
  await button('Top').click()
  await expect(pick('White tee')).toHaveCount(0)
  await pick('Leather jacket').click()
  await button('Bottoms').click()
  await expect(pick('Blue jeans')).toHaveCount(0)
  await button('My wardrobe').click()
  await pick('Blue jeans').click()
  await expect(pick('Blue jeans')).toHaveAttribute('aria-pressed', 'true')
  await button('Name and save').click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Concert')
  await button('Save fit').click()
  await expect(card(page, 'Concert')).toContainText('1 piece to get')

  // Each piece says what it is and whose it is.
  await card(page, 'Concert').click()
  const info = page.getByRole('dialog').getByRole('status')
  await page.getByRole('dialog').getByRole('button', { name: 'Blue jeans' }).click({ position: { x: 40, y: 120 } })
  await expect(info).toContainText('In fits1')
  await expect(info).toContainText('From your wardrobe')
  await page.getByRole('dialog').getByRole('button', { name: 'Leather jacket', exact: true }).click()
  await expect(info).toContainText('Future piece')
  await expect(page.locator('.beam polyline')).toHaveCount(1)
  await button('Close').click()

  // It stays out of the wardrobe and the normal outfits.
  await nav('Outfits').click()
  await expect(page.getByText('No fits yet')).toBeVisible()
  await nav('Wardrobe').click()
  await expect(page.locator('.card')).toHaveCount(2)

  // On the list, off again without losing the piece, and on again.
  const list = async () => {
    await nav('Future pieces').click()
    await page.getByRole('button', { name: /^Future fits/ }).click()
    await card(page, 'Concert').click()
    await button('Add Leather jacket to To buy').click()
    await expect(page.locator('.toget')).toContainText('On your list')
    await button('Close').click()
    await nav('To buy').click()
    await expect(card(page, 'Leather jacket')).not.toContainText('Concert')
  }
  await list()
  // Its page tells what it is for, and opens that fit.
  await card(page, 'Leather jacket').click()
  await expect(page.getByRole('dialog')).toContainText('For these future fits')
  await card(page, 'Concert').click()
  await expect(page.getByRole('heading', { name: 'Concert' })).toBeVisible()
  await button('Close').last().click()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await button('Edit').click()
  await button('Remove').click()
  await button('Really remove?').click()
  await expect(page.getByText('Nothing to buy')).toBeVisible()
  await list()
  await page.getByRole('checkbox').click()
  await button('Move to wardrobe').click()
  await button('Add to wardrobe').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await reload(page)
  await nav('Future pieces').click()
    await page.getByRole('button', { name: /^Future fits/ }).click()
  await expect(card(page, 'Concert')).toContainText('You own everything')
  await card(page, 'Concert').click()
  await button('I own it all. Move to Outfits').click()
  await expect(page.getByText('No future fits yet')).toBeVisible()
  await nav('Outfits').click()
  await card(page, 'Concert').click()
  await expect(page.getByRole('dialog').getByRole('group', { name: /^Outfit/ })).toHaveAccessibleName('Outfit: Blue jeans, Leather jacket')
})

test('the phone keyboard never covers the field being typed in', async ({ page }) => {
  await add(page, 'Blue jeans', 'Pants')
  // Browsers here have no keyboard, so this reports a smaller visible area the way a phone does.
  const keyboard = (height: number) =>
    page.evaluate((h) => {
      Object.defineProperty(visualViewport!, 'height', { configurable: true, get: () => innerHeight - h })
      visualViewport!.dispatchEvent(new Event('resize'))
    }, height)
  const seen = async (field: ReturnType<Page['locator']>) => {
    const box = (await field.boundingBox())!
    expect(box.y).toBeGreaterThan(0)
    expect(box.y + box.height).toBeLessThan(844 - 400)
  }

  await page.getByRole('button', { name: 'New fit' }).click()
  await page.getByRole('button', { name: 'Bottoms', exact: true }).click()
  await page.locator('.pick', { hasText: 'Blue jeans' }).click()
  await page.getByRole('button', { name: 'Name and save', exact: true }).click()
  const name = page.getByRole('textbox', { name: 'Name' })
  await name.focus()
  await keyboard(400)
  await expect(async () => seen(name)).toPass({ timeout: 2000 })
  await keyboard(0)
  await name.fill('Fit')
  await page.getByRole('button', { name: 'Save fit' }).click()

  await page.getByRole('button', { name: 'To buy' }).click()
  await page.getByRole('button', { name: 'Add to list' }).click()
  await choose(page, 'Jacket')
  for (const label of ['Name', 'Note or link']) {
    const field = page.getByLabel(label, { exact: true })
    await field.focus()
    await keyboard(400)
    await expect(async () => seen(field)).toPass({ timeout: 2000 })
  }
})

test('measurements are saved and used by the size guide', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const guide = page.getByRole('dialog', { name: 'Size guide' })
  await button('Profile').click()
  await button('Measurements').click()
  await button('Edit measurements').click()
  const shoes = page.getByRole('group', { name: 'Shoes', exact: true })
  await expect(shoes.getByRole('textbox')).toHaveCount(0)
  await shoes.getByRole('button', { name: '43', exact: true }).click()
  await page.getByRole('group', { name: 'Tops and jackets' }).getByRole('button', { name: 'M', exact: true }).click()
  await page.getByLabel('Chest', { exact: true }).fill('wide')
  await button('Save').click()
  await expect(page.getByRole('alert')).toContainText('Chest should be a number')
  await page.getByLabel('Chest', { exact: true }).fill('-98')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await button('Save').click()
  await expect(page.getByRole('alert')).toContainText('from 40 to 220 cm')
  await expect(page.getByRole('alert')).toBeInViewport()
  await page.getByLabel('Chest', { exact: true }).fill('98,5')
  await button('Save').click()
  await expect(page.getByRole('dialog', { name: 'My measurements' })).toHaveCount(0)

  // Changing another setting keeps them, also after a reload.
  await button('Settings').click()
  await page.getByRole('dialog').getByRole('button', { name: 'US', exact: true }).click()
  await button('Close').click()
  await reload(page)
  await button('Measurements').click()
  await expect(page.locator('.figure')).toContainText('Chest 98.5')
  await button('Edit measurements').click()
  await expect(page.getByLabel('Chest', { exact: true })).toHaveValue('98.5')
  await expect(shoes.getByRole('button', { name: 'US 9.5', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await button('Cancel').click()

  await button('Size guide').click()
  await expect(guide).toContainText('your chest (98.5 cm) points to M')
  await expect(guide.getByRole('status')).toHaveText('Europe48UK38US38')
  await guide.getByRole('button', { name: 'Shoes', exact: true }).click()
  await guide.getByRole('group', { name: 'Size from' }).getByRole('button', { name: 'UK' }).click()
  await guide.getByRole('group', { name: 'Your size' }).getByRole('button', { name: '6', exact: true }).click()
  await expect(guide.getByRole('status')).toHaveText('Europe39 or 40UK6US6.5 or 7')
  await guide.getByRole('button', { name: 'Close' }).click()
  await button('Wardrobe').click()

  // The form for a new piece opens it too, without losing what was filled in.
  await page.getByRole('button', { name: 'Add piece' }).click()
  await choose(page, 'Boots')
  await page.getByLabel('Name', { exact: true }).fill('Hiking boots')
  await button('What do these sizes mean?').click()
  await expect(guide.getByRole('group', { name: 'Size from' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(guide).toHaveCount(0)
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Hiking boots')
})

test('plan fits for days, change them, and see them in the calendar', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-30T10:00'))
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  await add(page, 'White tee', 'T-shirt')
  await add(page, 'Blue jeans', 'Pants')
  for (const [name, step, piece] of [['Gym', 'Top', 'White tee'], ['Office', 'Bottoms', 'Blue jeans']] as const) {
    await button('New fit').click()
    await button(step).click()
    await page.locator('.pick', { hasText: piece }).click()
    await button('Name and save').click()
    await page.getByRole('textbox', { name: 'Name' }).fill(name)
    await button('Save fit').click()
    await expect(card(page, name)).toBeVisible()
  }

  // From the calendar, for today.
  await button('Calendar').click()
  await button('Choose a fit').click()
  await dialog.locator('.card', { hasText: 'Gym' }).click()
  await expect(button('Today: Gym')).toBeVisible()

  // From a saved fit, for the same day and then for one in the next year.
  await button('My fits').click()
  await card(page, 'Office').click()
  await button('Plan for a day').click()
  await expect(dialog).toContainText('Goes next to Gym on that day')
  await page.getByLabel('Which day?').fill('2027-01-02')
  await expect(dialog).not.toContainText('Goes next to')
  await button('Save the day').click()
  await expect(dialog).toContainText('Planned for: Saturday 2 January 2027')
  await button('Close').click()

  await reload(page)
  await button('Calendar').click()
  await expect(button('Today: Gym')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await button('Next month').click()
  await button('Saturday 2 January 2027: Office').click()
  await button('Change fit').click()
  await dialog.locator('.card', { hasText: 'Gym' }).click()
  await button('Saturday 2 January 2027: Gym').click()
  await button('Take off this day').click()
  await expect(button('Saturday 2 January 2027')).toBeVisible()

  // Deleting a fit clears its days.
  await button('Previous month').click()
  await button('Today: Gym').click()
  await button('Open Gym').click()
  await menu(page.getByRole('dialog'), 'Delete')
  await button('Delete for good').click()
  await expect(button('Today')).toBeVisible()
})

test('a profile keeps a picture and a description, and collects favorites', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await add(page, 'White tee', 'T-shirt')
  await button('New fit').click()
  await button('Top').click()
  await page.locator('.pick', { hasText: 'White tee' }).click()
  await button('Name and save').click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Sunday')
  await button('Save fit').click()
  await expect(button('New fit')).toHaveCount(1)
  await card(page, 'Sunday').click()
  await button('Favorite').click()
  await expect(button('Favorite')).toHaveAttribute('aria-pressed', 'true')
  await button('Close').click()

  await button('Profile').click()
  await button('Edit profile').click()
  const dialog = page.getByRole('dialog')
  const picture = await page.evaluate(() => {
    const c = Object.assign(document.createElement('canvas'), { width: 300, height: 200 })
    c.getContext('2d')!.fillRect(0, 0, 300, 200)
    return c.toDataURL('image/png').split(',')[1]!
  })
  await page.locator('input[type=file]').first().setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') })
  await expect(dialog.locator('.avatar img')).toBeVisible()
  await page.getByLabel('Name', { exact: true }).fill('Sam')
  await page.getByLabel('About you').fill('Old football shirts')
  await button('Save').click()
  await expect(dialog).toHaveCount(0)

  await reload(page)
  await expect(page.getByRole('heading', { name: 'Sam' })).toBeVisible()
  await expect(page.getByText('Old football shirts')).toBeVisible()
  expect(await page.locator('.person .avatar img').evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([200, 200])
  await page.getByRole('button', { name: 'Favorites' }).click()
  await card(page, 'Sunday').click()
  await button('Favorite').click()
  await button('Close').click()
  await expect(page.getByText('tap the heart')).toBeVisible()

  await button('Edit profile').click()
  await button('Remove picture').click()
  await button('Save').click()
  await expect(page.locator('.person .avatar img')).toHaveCount(0)
})

test('back closes one sheet at a time, and an unfinished fit survives a refresh', async ({ page, context }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  await add(page, 'White tee', 'T-shirt')
  await button('Outfits').click()
  await button('Wardrobe').click()
  await card(page, 'White tee').click()
  await button('Edit').click()
  await expect(page.getByRole('dialog', { name: 'Edit piece' })).toBeVisible()
  await page.goBack()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Wardrobe' })).toBeVisible()

  // One sheet over another: back takes away the top one only.
  await card(page, 'White tee').click()
  await button('Edit').click()
  await button('What do these sizes mean?').click()
  await expect(dialog).toHaveCount(2)
  await page.goBack()
  await expect(dialog).toHaveCount(1)
  await button('Close').click()
  await expect(dialog).toHaveCount(0)
  // Closing with the button leaves nothing behind for the back button.
  await page.waitForFunction(() => !history.state?.sheet || document.querySelector('dialog[open]'))
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Outfits' })).toBeVisible()

  await button('New fit').click()
  await button('Top').click()
  await page.locator('.pick', { hasText: 'White tee' }).click()
  await reload(page)
  await expect(page.getByLabel('Outfit: White tee')).toBeVisible()
  await button('Close').click()
  await button('Leave').click()

  await button('Wardrobe').click()
  await page.getByLabel('Search your pieces').fill('tops')
  await expect(page.locator('.card')).toHaveCount(1)
  await page.getByLabel('Search your pieces').fill('boots')
  await expect(page.getByText('Nothing matches “boots”.')).toBeVisible()
  await context.setOffline(true)
  await expect(page.getByText('You’re offline.')).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByText('You’re offline.')).toHaveCount(0)
})

test('a lost part is brought back with the brush, also after saving', async ({ page }) => {
  await page.getByRole('button', { name: 'Add piece' }).click()
  await choose(page, 'T-shirt')
  await page.locator('input[type=file]').first().setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(await cutOutPicture(page), 'base64') })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const big = page.locator('.big img')
  const shape = () => big.evaluate((i: HTMLImageElement) => Math.round((i.naturalWidth / i.naturalHeight) * 10) / 10)
  const canvas = page.locator('.window canvas[data-ready]')
  /** Paints from one point to another. Both run from 0 to 1 across the photo. */
  const paint = async (from: number[], to: number[]) => {
    await expect(canvas).toBeVisible()
    await canvas.scrollIntoViewIfNeeded()
    const b = (await canvas.boundingBox())!
    await page.mouse.move(b.x + b.width * from[0]!, b.y + b.height * from[1]!)
    await page.mouse.down()
    await page.mouse.move(b.x + b.width * to[0]!, b.y + b.height * to[1]!, { steps: 4 })
    await page.mouse.up()
  }
  await expect(button('Touch up')).toBeVisible()
  await expect.poll(shape).toBe(1.7)

  // The red block is 100 by 60. Rubbing out its right part leaves a narrower one.
  await button('Touch up').click()
  await button('Rub out').click()
  await page.getByLabel('Brush size').fill('20')
  await paint([0.7, 0.2], [0.7, 0.6])
  await button('Save photo').click()
  await expect.poll(shape).toBeLessThan(1.4)
  await button('Add to wardrobe').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await reload(page)
  await page.locator('.card').click()
  await button('Edit').click()
  await expect.poll(shape).toBeLessThan(1.4)
  await button('Touch up').click()
  await paint([0.68, 0.3], [0.68, 0.5])
  await expect(button('Undo')).toBeEnabled()
  await button('Save photo').click()
  await expect.poll(shape).toBeGreaterThan(1.4)
  await button('Save').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => page.locator('.card img').evaluate((i: HTMLImageElement) => i.naturalWidth / i.naturalHeight)).toBeGreaterThan(1.4)
})

test('zoom with buttons, wheel and two fingers, and turn a photo', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Add piece').click()
  await choose(page, 'T-shirt')
  await page.locator('input[type=file]').first().setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(await cutOutPicture(page), 'base64') })
  await button('Touch up').click()
  const canvas = page.locator('.window canvas[data-ready]')
  await expect(canvas).toBeVisible()
  await page.locator('.window').scrollIntoViewIfNeeded()
  const zoom = page.getByLabel('Zoom', { exact: true })
  const wide = async () => (await canvas.boundingBox())!.width
  const first = await wide()
  await button('Zoom in').click()
  await expect(zoom).toHaveText('160%')
  expect(await wide()).toBeCloseTo(first * 1.6, 0)
  await button('Zoom out').click()
  await expect(zoom).toHaveText('100%')

  // The finished look leaves out what was removed, without saving.
  const corner = () => canvas.evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.filter((_, i) => i % 4 === 3).reduce((a, b) => a + b, 0))
  const withRest = await corner()
  await button('Finished look').click()
  await expect.poll(corner).toBeLessThanOrEqual(withRest)
  await button('Whole photo').click()

  // Two fingers move apart. The first one must not leave paint behind.
  const w = (await page.locator('.window').boundingBox())!
  const middle = { x: w.x + w.width / 2, y: w.y + w.height / 2 }
  const touch = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...xs: number[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: xs.map((x, id) => ({ x: middle.x + x, y: middle.y, id })) })
  await button('Rub out').click()
  await send('touchStart', -40)
  await send('touchStart', -40, 40)
  await send('touchMove', -60, 60)
  await send('touchMove', -80, 80)
  await send('touchEnd', -80)
  await send('touchMove', -20)
  await send('touchEnd')
  await expect(zoom).toHaveText('200%')
  await expect(button('Undo')).toBeDisabled()
  // One finger does paint.
  await send('touchStart', -40)
  await send('touchMove', 0)
  await send('touchEnd')
  await button('Undo').click()
  await expect(button('Undo')).toBeDisabled()

  // The red block is 100 by 60, so it is taller than wide after a quarter turn.
  const shape = () => page.locator('.big img').evaluate((i: HTMLImageElement) => Math.round((i.naturalWidth / i.naturalHeight) * 10) / 10)
  await button('Rotate').click()
  await button('Turn right').click()
  await expect(button('Undo')).toBeEnabled()
  await button('Save photo').click()
  await expect.poll(shape).toBe(0.6)
  await button('Touch up').click()
  await button('Rotate').click()
  await button('Turn left').click()
  await expect(button('Undo')).toBeDisabled()
  await page.getByLabel('Straighten').fill('30')
  await expect(button('Undo')).toBeEnabled()
  await button('Save photo').click()
  await expect.poll(shape).toBe(1.1)
  await button('Add to wardrobe').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => page.locator('.card img').evaluate((i: HTMLImageElement) => Math.round((i.naturalWidth / i.naturalHeight) * 10) / 10)).toBe(1.1)
})

test('several photos are added at once, and wait while you look around', async ({ page }) => {
  const picture = { mimeType: 'image/png', buffer: Buffer.from(await cutOutPicture(page), 'base64') }
  await page.getByRole('button', { name: 'Add piece' }).click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByLabel('Add several photos at once').click()])
  await chooser.setFiles([{ name: '1.png', ...picture }, { name: '2.png', ...picture }, { name: '3.png', ...picture }, { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('no') }])
  await expect(page.getByRole('heading', { name: 'New photos' })).toBeVisible()
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  const photos = page.getByRole('list', { name: 'Your photos' })
  await button('Photo 4, could not be opened').click()
  await expect(page.getByText('This picture could not be opened.')).toBeVisible()
  await button('Remove this photo').click()
  await button('Really remove it?').click()

  // Each photo has the whole form, and what was filled in stays while moving between them.
  await button(/^Photo 1/).click()
  await choose(page, 'T-shirt')
  await page.getByRole('group', { name: 'Size' }).getByRole('button', { name: 'M', exact: true }).click()
  await button('Are other photos “T-shirt” too?').click()
  await button('Photo 3 is “T-shirt” too').click()
  await button('Next photo').click()
  await expect(button(/^Photo 2/)).toHaveAttribute('aria-current', 'true')
  await button('Bottoms').click()
  await button('+ New type').click()
  await page.getByLabel('Name of the new type').fill('Culottes')
  await button('Add this type').click()
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Red culottes')
  await button('Touch up').click()
  await button('Rotate').click()
  await button('Turn right').click()
  await button('Save photo').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const shape = () => page.locator('.big img').evaluate((i: HTMLImageElement) => i.naturalWidth < i.naturalHeight)
  await expect.poll(shape).toBe(true)
  await button('Photo 3, T-shirt').click()
  await button('Head').click()
  await expect(button('Photo 3, not filled in yet')).toBeVisible()

  // Also while looking at other pages.
  await page.getByRole('button', { name: 'Wardrobe', exact: true }).click()
  await expect(page.getByText('3 new photos are waiting.')).toBeVisible()
  await button('Continue').click()
  await button('Photo 2, Red culottes').click()
  await expect.poll(shape).toBe(true)
  await button('Add 2 pieces').click()
  await expect(photos.getByRole('button', { name: /^Photo/ })).toHaveCount(1)

  await page.getByRole('button', { name: 'Wardrobe', exact: true }).click()
  await expect(page.getByText('One new photo is waiting.')).toBeVisible()
  await expect(page.locator('.card img')).toHaveCount(2)
  await expect(card(page, 'Red culottes')).toContainText('Culottes')
  await card(page, 'T-shirt').click()
  await expect(page.getByRole('dialog').getByText('M', { exact: true })).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button('Continue').click()
  await choose(page, 'Beanie')
  await button('Add 1 piece').click()
  await expect(card(page, 'Beanie')).toBeVisible()
  await expect(page.getByText('waiting.')).toHaveCount(0)
})

test('worn fits count for their pieces, and show what is never worn', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await add(page, 'White tee', 'T-shirt')
  await add(page, 'Black boots', 'Boots')
  await add(page, 'Blue jeans', 'Pants')
  await button('New fit').click()
  await button('Top').click()
  await page.locator('.pick', { hasText: 'White tee' }).click()
  await button('Bottoms').click()
  await page.locator('.pick', { hasText: 'Blue jeans' }).click()
  await button('Name and save').click()
  await page.getByLabel('Name', { exact: true }).fill('Easy day')
  await button('Save fit').click()
  await card(page, 'Easy day').click()
  await expect(page.getByText('Not worn yet.')).toBeVisible()
  await button('I’m wearing this today').click()
  await expect(page.getByText('Worn once, last today.')).toBeVisible()
  await button('Close').click()

  // It shows in the calendar, where it can be taken back.
  await reload(page)
  await button('Calendar').click()
  await expect(button('Today: Easy day, worn')).toBeVisible()
  await button('✓ Worn').click()
  await expect(button('Today: Easy day')).toBeVisible()
  await button('I wore this').click()
  await expect(button('Today: Easy day, worn')).toBeVisible()

  await button('Wardrobe').click()
  await sortBy(page, 'Worn least')
  await expect(page.locator('.card').first()).toContainText('Black boots')
  await expect(page.locator('.card').first()).toContainText('Not worn yet')
  await card(page, 'White tee').click()
  await expect(page.getByRole('dialog')).toContainText('once, last today')
  await button('Close').click()

  // Clearing the day clears what was worn on it.
  await button('Outfits').click()
  await button('Calendar').click()
  await button('Take off this day').click()
  await expect(page.locator('.day[aria-current]')).toBeVisible()
  await button('Wardrobe').click()
  await sortBy(page, 'Worn most')
  await expect(card(page, 'White tee')).toContainText('Not worn yet')
})

test('shuffle makes a fit around what was picked, and fits can be searched and sorted', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await add(page, 'White tee', 'T-shirt')
  await add(page, 'Blue jeans', 'Pants')
  await add(page, 'Grey pants', 'Pants')
  await add(page, 'Black boots', 'Boots')
  await button('Outfits').click()
  await button('Shuffle a fit').click()
  await expect(page.getByLabel(/^Outfit:.*(Blue jeans|Grey pants).*White tee.*Black boots/)).toBeVisible()
  const save = async (name: string) => {
    await button('Name and save').click()
    await page.getByLabel('Name', { exact: true }).fill(name)
    await button('Save fit').click()
    await expect(card(page, name)).toBeVisible()
  }
  await save('Zoo trip')

  // Jeans picked by hand stay, however often it shuffles.
  await button('New fit').click()
  await button('Bottoms').click()
  await page.locator('.pick', { hasText: 'Blue jeans' }).click()
  for (let n = 0; n < 4; n++) {
    await button('Shuffle').click()
    await expect(page.getByLabel(/^Outfit:.*Blue jeans.*White tee.*Black boots/)).toBeVisible()
  }
  await save('All day')

  await expect(page.locator('.card').first()).toContainText('All day')
  await card(page, 'Zoo trip').click()
  await button('I’m wearing this today').click()
  await button('Close').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await sortBy(page, 'Worn most')
  await expect(page.locator('.card').first()).toContainText('Zoo trip')
  await expect(page.locator('.card').first()).toContainText('Worn once')
  await page.getByLabel('Search your fits').fill('all')
  await expect(page.locator('.card')).toHaveCount(1)
  await page.getByLabel('Search your fits').fill('hat')
  await expect(page.getByText('Nothing matches “hat”.')).toBeVisible()
})

test('save a fit idea, and build a fit with its photo in view', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await add(page, 'White tee', 'T-shirt')
  await button('Ideas').click()
  await button('Add your first idea').click()
  await expect(button('Save idea')).toBeDisabled()
  await page.locator('input[type=file]').setInputFiles({ name: 'look.png', mimeType: 'image/png', buffer: Buffer.from(await cutOutPicture(page), 'base64') })
  await page.getByLabel('Name', { exact: true }).fill('Rainy day')
  await page.getByLabel('Note or link').fill('The long coat https://shop.example/look')
  await button('Save idea').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await reload(page)
  await button('Ideas').click()
  await card(page, 'Rainy day').click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('img', { name: 'Rainy day' })).toBeVisible()
  await expect(sheet.getByText('The long coat')).toBeVisible()
  await expect(sheet.getByRole('link', { name: 'Open link' })).toHaveAttribute('href', 'https://shop.example/look')
  await button('Edit').click()
  await page.getByLabel('Name', { exact: true }).fill('Storm day')
  await button('Save idea').click()
  await button('Build it with my pieces').click()

  // The photo can be moved, resized and put behind the pieces. It stays where it was put, also after a refresh.
  const photo = button('Photo of Storm day')
  const box = async () => (await photo.boundingBox())!
  /** It is laid down with a short movement first. */
  const still = () => expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0)
  await expect(photo).toBeVisible()
  await still()
  const first = await box()
  const drag = async (from: { x: number; y: number }, x: number, y: number) => {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + x, from.y + y, { steps: 4 })
    await page.mouse.up()
  }
  await drag({ x: first.x + 40, y: first.y + 40 }, 60, 90)
  const moved = await box()
  expect(moved.x - first.x).toBeCloseTo(60, 0)
  expect(moved.y - first.y).toBeCloseTo(90, 0)
  await drag({ x: moved.x + moved.width - 2, y: moved.y + moved.height - 2 }, 50, 50)
  const bigger = await box()
  expect(bigger.width).toBeGreaterThan(moved.width + 30)
  expect(bigger.x).toBeCloseTo(moved.x, 0)
  await expect(button('Bigger photo')).toHaveCount(0)
  await photo.click({ position: { x: 20, y: 20 } })
  await button('Smaller photo').click()
  await expect.poll(async () => (await box()).width).toBeLessThan(bigger.width)
  const kept = await box()
  // Behind the fit it only fades. It is held at any spot without a piece, and the button stays where it is.
  const flip = page.locator('.flip')
  const spot = await flip.boundingBox()
  await flip.click()
  await expect(flip).toHaveText('Bring to front')
  expect(await flip.boundingBox()).toEqual(spot)
  await still()
  expect(await box()).toEqual(kept)
  const stage = (await page.locator('.stage').boundingBox())!
  await drag({ x: stage.x + stage.width / 2, y: stage.y + stage.height * 0.6 }, -30, -40)
  const dragged = await box()
  expect(dragged.y - kept.y).toBeCloseTo(Math.max(-40, stage.y + 10 - kept.y), 0)
  await expect(page.getByRole('button', { name: 'Choose bottoms' })).toHaveAttribute('aria-pressed', 'false')
  await button('Bigger photo').click()
  await expect.poll(async () => (await box()).width).toBeGreaterThan(kept.width)
  await button('Smaller photo').click()
  await expect.poll(async () => (await box()).width).toBeCloseTo(kept.width, 0)
  // While arranging, a piece moves without the photo.
  await button('Top').click()
  await page.locator('.pick', { hasText: 'White tee' }).click()
  await button('Arrange').click()
  await expect(page.locator('.flat[aria-busy=false]')).toBeVisible()
  await still()
  const tee = page.locator('.arranging .piece')
  await tee.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.around')).toBeVisible()
  const lies = (await tee.boundingBox())!
  const rests = await box()
  await drag({ x: lies.x + lies.width / 2, y: lies.y + lies.height / 2 }, 30, 60)
  expect((await tee.boundingBox())!.y).toBeCloseTo(lies.y + 60, 0)
  expect(await box()).toEqual(rests)
  await button('Reset').click()
  await button('Pieces').click()
  await still()
  await flip.click()
  const last = await box()
  await reload(page)
  await expect(photo).toBeVisible()
  await still()
  expect((await box()).x).toBeCloseTo(last.x, 0)
  expect((await box()).width).toBeCloseTo(kept.width, 0)
  await button('Name and save').click()
  await button('Save fit').click()
  await expect(page.locator('.card')).toHaveCount(1)
  await page.locator('.card').click()
  await sheet.getByRole('button', { name: 'Edit' }).click()
  await expect(page.locator('.pinned')).toHaveCount(0)
  await button('Close').click()

  await button('Ideas').click()
  await card(page, 'Storm day').click()
  await button('Build it as a future fit').click()
  await expect(page.getByRole('heading', { name: 'New future fit' })).toBeVisible()
  await button('Close').click()
  await card(page, 'Storm day').click()
  await menu(page.getByRole('dialog'), 'Delete')
  await button('Delete for good').click()
  await expect(page.getByText('No ideas yet')).toBeVisible()
})

test('every color theme is readable in dark and light, and the choice is remembered', async ({ page }) => {
  await page.getByRole('button', { name: 'Profile' }).click()
  await page.getByRole('button', { name: 'Settings' }).click()
  for (const look of ['Dark', 'Light'])
    for (const theme of ['Forest', 'Ocean', 'Lavender', 'Honey', 'Mono', 'Berry']) {
      await page.getByRole('button', { name: look, exact: true }).click()
      await page.getByRole('button', { name: theme, exact: true }).click()
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase())
      // The contrast of text on what lies behind it, as the web accessibility rules measure it.
      const worst = await page.evaluate(() => {
        const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
        const probe = document.body.appendChild(document.createElement('i'))
        const light = (name: string) => {
          probe.style.color = `var(${name})`
          ctx.fillStyle = getComputedStyle(probe).color
          ctx.fillRect(0, 0, 1, 1)
          const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
        }
        const pairs = [['--ink', '--bg'], ['--soft', '--bg'], ['--ink', '--tile'], ['--ink', '--field'], ['--on-go', '--go'], ['--go', '--bg']]
        const all = pairs.map(([a, b]) => ({ pair: `${a} on ${b}`, ratio: (Math.max(light(a!), light(b!)) + 0.05) / (Math.min(light(a!), light(b!)) + 0.05) }))
        probe.remove()
        return all.sort((a, b) => a.ratio - b.ratio)[0]!
      })
      expect(worst.ratio, `${theme} ${look}: ${worst.pair}`).toBeGreaterThan(4.5)
    }
  await page.getByRole('button', { name: 'Ocean', exact: true }).click()
  await reload(page)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'ocean')
  await expect(page.locator('html')).toHaveAttribute('data-look', 'light')
})

test('sheets slide away, and nothing moves for people who asked for less motion', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const moving = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)
  await expect(page).toHaveTitle('Wardrobe · My Wardrobe')
  await button('Outfits').click()
  await expect(page).toHaveTitle('Outfits · My Wardrobe')
  await page.getByRole('button', { name: 'Profile' }).click()
  await button('Settings').click()
  // Closing it twice in a row counts once.
  await button('Close').dblclick()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Your profile' })).toBeVisible()

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button('Settings').click()
  expect(await moving()).toBe(0)
  await button('Close').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('names are suggested from the photo and the details, and only used when tapped', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const names = page.getByRole('group', { name: 'Name suggestions' })
  await button('Add piece').click()
  await page.locator('input[type=file]').first().setInputFiles({ name: 'tee.png', mimeType: 'image/png', buffer: Buffer.from(await cutOutPicture(page, true), 'base64') })
  await button('Tops').click()
  await button('T-shirt').click()
  await expect(names.getByRole('button')).toHaveCount(1)
  const plain = (await names.getByRole('button').textContent())!
  expect(plain).toMatch(/^[A-Z][a-z]+ t-shirt$/)
  await button('+ Brand').click()
  await page.getByRole('textbox', { name: 'Brand' }).fill('Nike')
  await expect(names.getByRole('button')).toHaveText([plain.replace('t-shirt', 'Nike t-shirt'), plain, 'Nike t-shirt'])
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('')

  // They make way for a name of your own.
  await page.getByLabel('Name', { exact: true }).fill('Lucky shirt')
  await expect(names).toHaveCount(0)
  await page.getByLabel('Name', { exact: true }).fill('')
  await names.getByRole('button', { name: 'Nike t-shirt', exact: true }).click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Nike t-shirt')
  await button('Add to wardrobe').click()
  await expect(card(page, 'Nike t-shirt')).toBeVisible()

  await add(page, 'Blue jeans', 'Pants')
  await button('New fit').click()
  await button('Shuffle').click()
  await button('Name and save').click()
  await names.getByRole('button', { name: 'Nike t-shirt and blue jeans' }).click()
  await button('Save fit').click()
  await expect(card(page, 'Nike t-shirt and blue jeans')).toBeVisible()
})

test('the first page shows what to wear today, an idea and the newest pieces', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('')
  await reload(page)
  await expect(page.getByRole('heading', { name: /^(Good|Hello)/ })).toBeVisible()
  await button('Add your first piece').click()
  await add(page, 'White tee', 'T-shirt')
  await add(page, 'Blue jeans', 'Pants')
  await button('Today').click()
  const idea = page.getByRole('region', { name: 'How about this?' })
  await expect(idea.getByLabel('Outfit: Blue jeans, White tee')).toBeVisible()
  await idea.getByRole('button', { name: 'Another one' }).click()
  await idea.getByRole('button', { name: 'Use this fit' }).click()
  await button('Name and save').click()
  await page.getByLabel('Name', { exact: true }).fill('Easy day')
  await button('Save fit').click()
  await expect(card(page, 'Easy day')).toBeVisible()

  await button('Today').click()
  const today = page.getByRole('region', { name: 'Today’s fit' })
  await today.getByRole('button', { name: 'Choose a fit' }).click()
  await button('Choose a fit').click()
  await page.getByRole('dialog').locator('.card', { hasText: 'Easy day' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button('Today').click()
  await today.getByRole('button', { name: 'I’m wearing this' }).click()
  await expect(today.getByRole('button', { name: '✓ Worn today' })).toBeVisible()
  await today.getByRole('button', { name: 'Open Easy day' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Favorite' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('region', { name: 'Your favorites' }).getByText('Easy day')).toBeVisible()

  // A tapped piece opens in the wardrobe, once.
  await page.getByRole('region', { name: 'Your newest pieces' }).locator('.card', { hasText: 'Blue jeans' }).click()
  await expect(page.getByRole('dialog', { name: 'Blue jeans' })).toBeVisible()
  await button('Close').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button('Outfits').click()
  await button('Wardrobe').click()
  await expect(page.getByRole('heading', { name: 'Wardrobe', exact: true })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('arrange a fit with mouse, fingers and buttons, keep it, and go back to the automatic layout', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  for (const [name, type] of [['White tee', 'T-shirt'], ['Blue jeans', 'Pants']] as const) await add(page, name, type)
  await button('New fit').click()
  await button('Choose top').click()
  await page.locator('.pick', { hasText: 'White tee' }).click()
  await button('Choose bottoms').click()
  await page.locator('.pick', { hasText: 'Blue jeans' }).click()
  await button('Arrange').click()
  const board = page.getByRole('group', { name: 'Arrange your fit' })
  await expect(board).toHaveAttribute('aria-busy', 'false')
  const jeans = board.getByRole('button', { name: 'Blue jeans' })
  const styleOf = (what = jeans) => what.evaluate((e: HTMLElement) => ({ left: parseFloat(e.style.left), width: parseFloat(e.style.width), turn: parseFloat(e.style.rotate || '0') }))
  const before = await styleOf()

  const box = (await jeans.boundingBox())!
  const middle = { x: box.x + box.width / 2, y: box.y + box.height * 0.7 }
  await page.mouse.move(middle.x, middle.y)
  await page.mouse.down()
  await page.mouse.move(middle.x + 60, middle.y, { steps: 4 })
  await page.mouse.up()
  await expect(jeans).toHaveAttribute('aria-pressed', 'true')
  const dragged = await styleOf()
  expect(dragged.left).toBeGreaterThan(before.left + 10)
  expect(dragged.width).toBeCloseTo(before.width, 0)

  await button('Bigger').click()
  await button('Turn right').click()
  expect((await styleOf()).turn).toBe(10)
  expect((await styleOf()).width).toBeGreaterThan(dragged.width)
  await expect(board.getByRole('button').last()).toHaveAccessibleName('White tee')
  await button('Forward').click()
  await expect(board.getByRole('button').last()).toHaveAccessibleName('Blue jeans')

  // Two fingers move apart, also when they are next to the piece.
  const touch = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...xs: number[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: xs.map((x, id) => ({ x: middle.x + 60 + x, y: middle.y, id })) })
  await button('Smaller').click()
  await button('Smaller').click()
  const wide = (await styleOf()).width
  await send('touchStart', -20)
  await send('touchStart', -20, 20)
  await send('touchMove', -25, 25)
  await send('touchMove', -30, 30)
  await send('touchEnd')
  await expect.poll(async () => (await styleOf()).width / wide).toBeCloseTo(1.5, 1)

  // It survives a refresh, and shows the same everywhere.
  const kept = await styleOf()
  await reload(page)
  await expect(board).toHaveAttribute('aria-busy', 'false')
  expect((await styleOf()).turn).toBe(kept.turn)
  await button('Name and save').click()
  await page.getByLabel('Name', { exact: true }).fill('Tilted')
  await button('Save fit').click()
  await expect(card(page, 'Tilted')).toBeVisible()
  const shown = await styleOf(card(page, 'Tilted').locator('.piece').last())
  expect(shown.turn).toBe(kept.turn)
  expect(shown.width).toBeCloseTo(kept.width, 0)

  await menu(card(page, 'Tilted'), 'Arrange')
  await button('Reset').click()
  await expect.poll(async () => (await styleOf()).turn).toBe(0)
  await button('Name and save').click()
  await button('Save fit').click()
  await expect(card(page, 'Tilted')).toBeVisible()
  expect((await styleOf(card(page, 'Tilted').locator('.piece').first())).turn).toBe(0)
})

test('pieces can be favorites, from the three dots or the heart, and are found together', async ({ page }) => {
  await add(page, 'White tee', 'T-shirt')
  await add(page, 'Blue jeans', 'Jeans')
  const chip = page.getByRole('button', { name: 'Favorites', exact: true })
  await expect(chip).toHaveCount(0)
  await menu(card(page, 'Blue jeans'), 'Add to favorites')
  await chip.click()
  await expect(page.locator('.card')).toHaveText([/Blue jeans/])
  await reload(page)
  await chip.click()
  await card(page, 'Blue jeans').click()
  await page.getByRole('button', { name: 'Favorite', exact: true }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.locator('.card')).toHaveCount(2)
})

test('post an arranged fit, see the profile as others do, and make it public', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog').last()
  await add(page, 'Secret name tee', 'T-shirt', { Brand: 'Nike', Color: 'Red', Size: 'M' })
  await add(page, 'Blue jeans', 'Jeans')
  await button('New fit').click()
  await button('Choose top').click()
  await page.locator('.pick', { hasText: 'Secret name tee' }).click()
  await button('Choose bottoms').click()
  await page.locator('.pick', { hasText: 'Blue jeans' }).click()
  await button('Name and save').click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Sunday')
  await button('Save fit').click()

  await menu(card(page, 'Sunday'), 'Post')
  const board = page.getByRole('group', { name: 'Arrange your fit' })
  await expect(board).toHaveAttribute('aria-busy', 'false')
  await board.getByRole('button', { name: 'Blue jeans' }).focus()
  await page.keyboard.press('Enter')
  await button('Bigger').click()
  await button('Next').click()
  await page.getByRole('textbox', { name: 'Username' }).fill('x')
  await button('Save').click()
  await expect(dialog.getByRole('alert')).toContainText('3 to 20')
  await page.getByRole('textbox', { name: 'Username' }).fill('@Sam_Fits')
  await page.getByLabel('About you').fill('Old football shirts')
  await button('Save').click()
  await expect(page.getByText('Only your followers will see this.')).toBeVisible()
  await expect(page.getByAltText('Your post')).toBeVisible()
  await page.getByLabel('Caption').fill('Match day')
  await button('Post').click()

  await expect(page.getByText('@sam_fits')).toBeVisible()
  await reload(page)
  await card(page, 'Sunday').getByRole('button').first().click()
  await expect(dialog.getByText('Match day')).toBeVisible()
  // The picture is really drawn, and tells nothing but type, color and brand.
  const red = await dialog.locator('.whole').evaluate(async (img: HTMLImageElement) => {
    await img.decode()
    const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight })
    const ctx = c.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const px = ctx.getImageData(0, 0, c.width, c.height).data
    let n = 0
    for (let i = 0; i < px.length; i += 4) if (px[i]! > 180 && px[i + 1]! < 90 && px[i + 3]! > 200) n++
    return n / (c.width * c.height)
  })
  expect(red).toBeGreaterThan(0.05)
  await dialog.getByRole('button', { name: 'T-shirt', exact: true }).click()
  await expect(dialog.getByRole('status')).toHaveText('T-shirtColorRedBrandNike')
  await button('In this fit').click()
  await expect(dialog.getByRole('listitem').filter({ hasText: 'T-shirt' })).toHaveText('T-shirt Red, Nike')
  await expect(dialog.getByRole('status')).toHaveCount(0)
  const stored = await page.evaluate(() => localStorage.getItem('posts'))
  expect(stored).not.toContain('Secret')
  expect(stored).not.toContain('Size')
  await button('Close').click()

  await button('How others see you').click()
  await expect(page.getByText('This profile is private.')).toBeVisible()
  await expect(page.getByText('Old football shirts')).toHaveCount(0)
  await button('A follower').click()
  await expect(card(page, 'Sunday')).toBeVisible()
  await expect(page.getByText('Old football shirts')).toBeVisible()
  await button('Done').click()
  await button('Settings').click()
  await button('Public').click()
  await expect(button('Public')).toHaveAttribute('aria-pressed', 'true')
  await button('Close').click()
  await button('How others see you').click()
  await expect(card(page, 'Sunday')).toBeVisible()
  await button('Done').click()

  // A change to the fit shows on its post, which keeps its place and its caption.
  const posted = () => page.evaluate(() => JSON.parse(localStorage.getItem('posts')!) as { id: string; name: string; caption: string; photo: string; created_at: string; pieces: unknown[] }[])
  const [first] = await posted()
  await button('My fits').click()
  await menu(card(page, 'Sunday'), 'Edit')
  await page.locator('.tabs').getByRole('button', { name: 'Bottoms', exact: true }).click()
  await page.locator('.pick.none').click()
  await button('Name and save').click()
  await expect(page.getByText('This fit is posted, so the post changes too.')).toBeVisible()
  await page.getByRole('textbox', { name: 'Name' }).fill('Sunday')
  await button('Save fit').click()
  await expect(card(page, 'Sunday')).toBeVisible()
  const [second, ...others] = await posted()
  expect(others).toEqual([])
  expect(second).toMatchObject({ id: first!.id, caption: 'Match day', created_at: first!.created_at })
  expect([first!.pieces.length, second!.pieces.length, second!.photo === first!.photo]).toEqual([2, 1, false])

  // Its card is marked, and it can come first.
  await expect(card(page, 'Sunday').getByTitle('Posted')).toBeVisible()
  await menu(card(page, 'Sunday'), 'Copy')
  await expect(page.locator('.card')).toHaveCount(2)
  await expect(page.getByTitle('Posted')).toHaveCount(1)
  await page.goto('/#outfits')
  await sortBy(page, 'Posted first')
  await expect(page.locator('.card').first().getByTitle('Posted')).toBeVisible()
  await menu(page.locator('.card').last(), 'Delete')
  await button('Delete for good').click()
  await expect(page.locator('.card')).toHaveCount(1)
  await button('Profile').click()
  await button('My fits').click()

  // Posting it again moves the same post to the top.
  await menu(card(page, 'Sunday'), 'Post again')
  await button('Next').click()
  await expect(page.getByLabel('Caption')).toHaveValue('Match day')
  await dialog.getByRole('button', { name: 'Post again', exact: true }).click()
  await expect(page.getByText('@sam_fits')).toBeVisible()
  const [third, ...more] = await posted()
  expect(more).toEqual([])
  expect(third!.id).toBe(first!.id)
  expect(third!.created_at > first!.created_at).toBe(true)

  // Deleting the post keeps the fit.
  await menu(card(page, 'Sunday'), 'Delete post')
  await button('Delete for good').click()
  await button('Posts').click()
  await expect(page.getByText('press Post')).toBeVisible()
  await button('My fits').click()
  await expect(card(page, 'Sunday')).toBeVisible()
})

const DOT = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect x="60" y="40" width="180" height="300" fill="teal"/></svg>')}`
const friend = (id: string, open: boolean, day: string) => ({
  id, username: id, name: id[0]!.toUpperCase() + id.slice(1), open, about: `All about ${id}`,
  posts: [{ id: `${id}-1`, name: `${id} fit`, caption: '', pieces: [], created_at: `${day}T10:00:00Z`, photoUrl: DOT }],
})

test('follow friends, answer a request, like, save and block', async ({ page }) => {
  await page.goto('/')
  await page.evaluate((w) => localStorage.setItem('friends', JSON.stringify(w)), { people: [friend('alex', true, '2026-12-20'), friend('robin', false, '2026-12-21'), friend('kim', true, '2026-12-22')], followers: { kim: false, alex: true } })
  await page.goto('/#friends')
  await reload(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog').last()
  const human = (name: string) => page.locator('.human', { hasText: name })
  const bell = (name: string) => button(name).filter({ visible: true })
  await button('Choose a username').click()
  await page.getByRole('textbox', { name: 'Username' }).fill('sam')
  await button('Save').click()

  // A request keeps the mark until it is answered.
  await bell('Notifications, something new').click()
  await expect(page.locator('.news')).toHaveText([/Kim wants to follow you/])
  await button('Accept kim').click()
  await expect(bell('Notifications')).toBeVisible()
  await expect(button('Accept kim')).toHaveCount(0)
  await button('Friends').filter({ visible: true }).click()

  await button('People').click()
  const search = page.getByLabel('Find people')
  await search.fill('nobody')
  await expect(page.getByText('Nobody here is called “nobody”.')).toBeVisible()
  await search.fill('alex')
  await expect(human('@alex')).toContainText('follows you')
  await human('@alex').getByRole('button').click()
  await expect(page.locator('.card', { hasText: 'alex fit' })).toBeVisible()
  await expect(page.getByText('Follows you', { exact: true })).toBeVisible()
  await button('Follow back').click()
  await expect(button('Following')).toBeVisible()
  // It is a page with its own address.
  await reload(page)
  await expect(button('Following')).toBeVisible()
  await button('Back').click()

  // A private profile shows nothing before the request is accepted.
  await search.fill('robin')
  await human('@robin').getByRole('button').click()
  await expect(page.getByText('This profile is private.')).toBeVisible()
  await expect(page.getByText('All about robin')).toHaveCount(0)
  await button('Ask to follow').click()
  await button('Asked').click()
  await expect(button('Take back the request')).toBeVisible()
  await page.keyboard.press('Escape')
  await button('Back').click()

  await button('Feed').click()
  const post = page.getByRole('article')
  await expect(post).toHaveCount(1)
  await post.getByRole('button', { name: 'Like' }).click()
  await post.getByRole('button', { name: 'Open alex fit' }).click()
  await expect(dialog.getByRole('button', { name: 'Like' })).toHaveAttribute('aria-pressed', 'true')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-pressed', 'true')
  await button('Close').click()
  await button('People').click()
  const known = (name: string) => page.locator('.friend', { hasText: name })
  await expect(known('@robin')).toContainText('asked')
  // Someone who follows back is there once.
  await expect(known('@alex')).toHaveCount(1)
  await expect(known('@alex')).toContainText('follows you too')
  await menu(known('@kim'), 'Remove follower')
  await button('Remove').click()
  await expect(known('@kim')).toHaveCount(0)

  await button('Profile').click()
  await button('Saved').click()
  await card(page, 'alex fit').getByRole('button').first().click()
  await dialog.getByRole('button', { name: /^Alex/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('All about alex')).toBeVisible()
  await page.getByRole('button', { name: 'More options' }).click()
  await button('Block').click()
  await button('Block').click()
  await expect(page.getByRole('heading', { name: 'Friends' })).toBeVisible()
  await button('People').click()
  await expect(human('@alex')).toHaveCount(1)
  await button('Unblock').click()
  await expect(human('@alex')).toHaveCount(0)
})

test('notifications are marked until they are seen', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(
    (w) => localStorage.setItem('friends', JSON.stringify(w)),
    {
      people: [friend('alex', true, '2026-12-20'), friend('robin', false, '2026-12-21')],
      seenNews: '2026-12-20T12:00:00Z',
      news: [
        { id: '1', kind: 'follower', by: 'alex', at: '2026-12-20T10:00:00Z' },
        { id: '2', kind: 'accepted', by: 'robin', at: '2026-12-21T10:00:00Z' },
        { id: '3', kind: 'like', by: 'alex', at: '2026-12-22T10:00:00Z', postId: 'gone' },
      ],
    },
  )
  await page.goto('/#friends')
  await reload(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Choose a username').click()
  await page.getByRole('textbox', { name: 'Username' }).fill('sam')
  await button('Save').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await button('Notifications, something new').filter({ visible: true }).click()
  await expect(page.locator('.news.fresh')).toHaveText([/Alex liked your post/, /Robin accepted your request/])
  await expect(page.locator('.news:not(.fresh)')).toHaveText([/Alex follows you/])
  await expect(button('Notifications').filter({ visible: true })).toBeVisible()
  await reload(page)
  await expect(page.locator('.news')).toHaveCount(3)
  await expect(page.locator('.news.fresh')).toHaveCount(0)
  await page.getByRole('button', { name: /Robin accepted/ }).click()
  await expect(page.getByRole('heading', { name: 'Robin' })).toBeVisible()
  for (const width of [360, 390, 900]) {
    await page.setViewportSize({ width, height: 600 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  await expect(button('Profile').filter({ visible: true })).toBeInViewport({ ratio: 1 })
})

test('keep the invite list', async ({ page }) => {
  await page.goto('/#friends')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Invite friends').click()
  await page.getByLabel('Google email of your friend').fill('Friend@Example.com')
  await button('Add to list').click()
  const row = page.locator('.human', { hasText: 'friend@example.com' })
  await expect(row).toContainText('Not joined yet')
  await menu(row, 'Take off the list')
  await button('Take off').click()
  await expect(row).toHaveCount(0)
})

test('read the privacy and terms pages without signing in', async ({ page }) => {
  for (const [file, title] of [['privacy', 'Privacy'], ['terms', 'Terms']]) {
    await page.goto(`${file}.html`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title!)
  }
})

test('build a fit around a dress, and get swapped bottoms back', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await add(page, 'Red dress', 'Dress', { Size: '38' })
  await add(page, 'Blue jeans', 'Jeans')
  await add(page, 'White blazer', 'Blazer')
  await expect(card(page, 'Red dress')).toContainText('EU 38')
  await button('New fit').click()
  await button('Choose bottoms').click()
  await page.locator('.pick', { hasText: 'Blue jeans' }).click()
  await button('Full body').click()
  await page.locator('.pick', { hasText: 'Red dress' }).click()
  await expect(page.getByRole('status')).toContainText('Blue jeans came off')
  await button('Undo').click()
  await expect(button('Change Blue jeans')).toBeVisible()
  await expect(button('Change Red dress')).toHaveCount(0)
  await page.locator('.pick', { hasText: 'Red dress' }).click()
  await expect(button('Choose bottoms')).toHaveCount(0)
  await button('Choose top').click()
  await page.locator('.pick', { hasText: 'White blazer' }).click()
  await button('Name and save').click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Dinner')
  await button('Save fit').click()
  await expect(page.getByLabel('Outfit: Red dress, White blazer').first()).toBeVisible()
})

test('touch up says when the photo cannot be shown, and tries again', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Add piece').click()
  await page.locator('input[type=file]').first().setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(await cutOutPicture(page), 'base64') })
  await expect(button('Touch up')).toBeVisible()
  // Browsers can refuse to decode ahead of time when memory is short. That alone must not matter.
  await page.evaluate(() => {
    HTMLImageElement.prototype.decode = () => Promise.reject(new Error('Out of memory'))
  })
  const canvas = page.locator('.window canvas[data-ready]')
  await button('Touch up').click()
  await expect(canvas).toBeVisible()
  await page.getByRole('dialog', { name: 'Touch up' }).getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('dialog', { name: 'Touch up' })).toHaveCount(0)

  await page.evaluate(() => {
    const real = window.createImageBitmap
    let broken = true
    window.createImageBitmap = ((...a: Parameters<typeof real>) => (broken ? Promise.reject(new Error('Broken')) : real(...a))) as typeof real
    addEventListener('mend', () => (broken = false))
  })
  await button('Touch up').click()
  await expect(page.getByRole('alert')).toContainText('couldn’t be shown')
  await page.evaluate(() => dispatchEvent(new Event('mend')))
  await button('Try again').click()
  await expect(canvas).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('an open app offers to reload when a new version is there', async ({ page }) => {
  await page.evaluate(() => navigator.serviceWorker.ready)
  await reload(page)
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await reload(page)
  await expect(page.getByRole('button', { name: 'Add piece' })).toBeVisible()
  await expect(page.getByText('A new version is ready.')).toHaveCount(0)
  await page.evaluate(() => navigator.serviceWorker.dispatchEvent(new Event('controllerchange')))
  await expect(page.getByText('A new version is ready.')).toBeVisible()
  await page.getByRole('status').getByRole('button', { name: 'Update' }).click()
  await expect(page.getByText('A new version is ready.')).toHaveCount(0)
})

test('every page says which version it is', async ({ page }) => {
  const line = page.locator('.version')
  await expect(line).toContainText(/^Version (test|\d+), \d+ \w+ \d{4}/)
  await expect(line).toContainText('Latest version')
  // A newer one is out.
  await page.route('**/version.json*', (r) => r.fulfill({ json: { number: 1e9, date: '2099-01-01' } }))
  await reload(page)
  // It is tried once by itself. Here that cannot work, so there is a button, also in sight at the top of a long page.
  await expect(line.getByRole('button', { name: 'Update' })).toBeVisible()
  await expect(page.getByRole('status').getByRole('button', { name: 'Update' })).toBeInViewport()
  await page.getByRole('button', { name: 'Later' }).click()
  await expect(page.getByRole('status')).toHaveCount(0)
  await expect(line).not.toContainText('Latest version')
  // Photos that still wait to be added would be lost, so they come first.
  await page.locator('input[type=file][multiple]').or(page.getByRole('button', { name: 'Add piece' })).first().click()
  await page.locator('input[type=file][multiple]').setInputFiles([1, 2].map((n) => ({ name: `${n}.png`, mimeType: 'image/png', buffer: Buffer.from('') })))
  await expect(page.getByRole('heading', { name: 'New photos' })).toBeVisible()
  await expect(line).toContainText('Add your new photos first')
  await expect(page.getByRole('button', { name: 'Update' })).toHaveCount(0)
})

test('paste and drag pictures in', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const picture = await cutOutPicture(page)
  /** Sends what a browser sends for a paste or a drag. */
  const send = (what: 'paste' | 'dragover' | 'drop', { count = 1, html = '', links = '', on = 'body' } = {}) =>
    page.evaluate(
      ({ what, count, html, links, on, picture }) => {
        const data = new DataTransfer()
        const bytes = Uint8Array.from(atob(picture), (c) => c.charCodeAt(0))
        for (let i = 0; i < count; i++) data.items.add(new File([bytes], `${i}.png`, { type: 'image/png' }))
        if (html) data.setData('text/html', html)
        if (links) data.setData('text/uri-list', links)
        const event = what === 'paste' ? new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }) : new DragEvent(what, { dataTransfer: data, bubbles: true, cancelable: true })
        document.querySelector(on)!.dispatchEvent(event)
        return event.defaultPrevented
      },
      { what, count, html, links, on, picture },
    )

  // Over the wardrobe, a drag shows where it goes, and a picture opens the form.
  await send('dragover')
  await expect(page.locator('.droparea')).toContainText('Drop one picture, or several at once')
  await send('drop')
  await expect(page.locator('.droparea')).toHaveCount(0)
  const form = page.getByRole('dialog', { name: 'Add a piece' })
  await expect(form.locator('.big img')).toBeVisible()
  const first = await form.locator('.big img').getAttribute('src')

  // Text that is pasted into a field stays text. A picture replaces the one in the form.
  await choose(page, 'T-shirt')
  expect(await send('paste', { count: 0, html: '<img src="https://example.com/a.png">', on: 'dialog input:not([type=file])' })).toBe(false)
  await expect(button('Touch up')).toBeVisible()
  await send('paste')
  await expect.poll(() => form.locator('.big img').getAttribute('src')).not.toBe(first)
  await expect(button('Touch up')).toBeVisible()

  // Nothing is taken while something else covers the form.
  await button('Touch up').click()
  await send('dragover')
  await expect(page.locator('.droparea')).toHaveCount(0)
  await page.getByRole('dialog', { name: 'Touch up' }).getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('dialog', { name: 'Touch up' })).toHaveCount(0)

  // A website that keeps its pictures to itself.
  await page.route('https://shop.example/**', (r) => r.abort())
  await send('drop', { count: 0, html: '<a href="https://shop.example/"><img src="https://shop.example/a.jpg"></a>', links: 'https://shop.example/' })
  await expect(page.getByRole('alert')).toContainText('Copy image')
  await button('Close message').click()
  // And one that shares them.
  await page.route('https://open.example/**', (r) => r.fulfill({ contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: Buffer.from(picture, 'base64') }))
  const before = await form.locator('.big img').getAttribute('src')
  await send('drop', { count: 0, html: '<img src="https://open.example/a.png">' , links: 'https://open.example/a.png' })
  await expect.poll(() => form.locator('.big img').getAttribute('src')).not.toBe(before)
  await expect(button('Touch up')).toBeVisible()
  await form.getByRole('button', { name: 'Cancel', exact: true }).click()
  await button('Leave').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // Several go to their own page, and more can be added there.
  await settled(page)
  await send('drop', { count: 2 })
  await expect(page.getByRole('heading', { name: 'New photos' })).toBeVisible()
  await send('paste')
  await expect(page.locator('.batch .strip button')).toHaveCount(3)

  for (const [menuName, dialog] of [['To buy', 'Add to your list'], ['Future pieces', 'Add a future piece'], ['Ideas', 'Add an idea']] as const) {
    await page.getByRole('navigation').getByRole('button', { name: menuName, exact: true }).or(page.locator('.topbar').getByRole('button', { name: menuName, exact: true })).filter({ visible: true }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: menuName })).toBeVisible()
    await send('paste')
    await expect(page.getByRole('dialog', { name: dialog }).locator('img').first()).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel', exact: true }).click()
    if (menuName !== 'Ideas') await button('Leave').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
})

test('details and own tags become filters, areas offer their types, and the changes are listed', async ({ page }) => {
  await page.goto('/#wardrobe')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await add(page, 'Wool pullover', 'Beanie', { Season: 'Fall' })
  await button('Add piece').click()
  const areas = page.getByRole('group', { name: 'Where does it go?' }).getByRole('button')
  await expect(areas).toHaveText(['Head', 'Tops', 'Jackets', 'Bottoms', 'Full body', 'Shoes', 'Accessories'])
  await areas.last().click()
  await expect(page.getByText('Jewelry and watches')).toBeVisible()
  await button('Glasses').click()
  await page.getByLabel('Name', { exact: true }).fill('Round glasses')
  await setDetail(page, 'Season', 'Summer')
  await setDetail(page, 'Season', 'Fall')
  await button('+ Your own').click()
  await page.getByLabel('Your own detail or tag').fill('gym')
  await button('Add it').click()
  await button('Add to wardrobe').click()
  await add(page, 'Steel watch', 'Watch')

  await button('Accessories').click()
  await page.getByRole('group', { name: 'Types' }).getByRole('button', { name: 'Glasses' }).click()
  await expect(card(page, 'Round glasses')).toBeVisible()
  await expect(card(page, 'Steel watch')).toHaveCount(0)
  await button('All').click()
  await expect(card(page, 'Steel watch')).toBeVisible()

  await page.getByRole('button', { name: /^Filter/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Fall', exact: true }).click()
  await button('Show 2 pieces').click()
  await page.getByRole('button', { name: /^Filter/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'gym', exact: true }).click()
  await button('Show 1 piece').click()
  await expect(card(page, 'Round glasses')).toBeVisible()

  await button('What’s new').click()
  await expect(page.getByRole('dialog', { name: 'What’s new' }).getByText('The first version')).toBeVisible()
})

test('give a fit two bottoms and a background, undo steps, and post it', async ({ page }) => {
  await page.goto('/#wardrobe')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await add(page, 'White tee', 'T-shirt')
  await add(page, 'Red skirt', 'Skirt')
  await add(page, 'Black tights', 'Leggings')
  await add(page, 'Boots', 'Boots')
  await page.goto('/#fit')
  const tab = (name: string) => page.locator('.tabs').getByRole('button', { name, exact: true }).click()
  const pick = (name: string) => page.locator('.pick', { hasText: name })
  await tab('Bottoms')
  await pick('Red skirt').click()
  await button('+ Second piece').click()
  await expect(pick('Red skirt')).toHaveCount(0)
  await pick('Black tights').click()
  await expect(button('Change Red skirt')).toBeVisible()
  await expect(button('Change Black tights')).toBeVisible()
  await button('Undo the last change').click()
  await expect(button('Change Black tights')).toHaveCount(0)
  await pick('Black tights').click()

  await button('Shuffle').click()
  await expect(button('Change White tee')).toBeVisible()
  await button('Undo the last change').click()
  await expect(button('Change White tee')).toHaveCount(0)

  await button('Background').click()
  await button('Pattern').click()
  await button('Hearts').click()
  await expect(page.locator('.stage')).toHaveAttribute('style', /svg/)
  await button('Photo').click()
  await page.locator('.backdrop input[type=file]').setInputFiles({ name: 'wall.png', mimeType: 'image/png', buffer: Buffer.from(await cutOutPicture(page), 'base64') })
  await expect(page.locator('.stage')).toHaveAttribute('style', /blob:/)
  await button('Done').click()
  await button('Name and save').click()
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Red day')
  await button('Save fit').click()
  await expect(card(page, 'Red day').locator('.pic')).toHaveAttribute('style', /blob:/)
  await reload(page)
  await expect(card(page, 'Red day').locator('.pic')).toHaveAttribute('style', /blob:/)

  await menu(card(page, 'Red day'), 'Post')
  await expect(page.locator('.stage')).toHaveAttribute('style', /blob:/)
  await button('Next').click()
  await page.getByRole('textbox', { name: 'Username' }).fill('tester')
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('dialog', { name: 'Post this fit' }).getByRole('button', { name: 'Post', exact: true }).click()
  await expect(page.locator('.pic.whole img')).toBeVisible()
})

test('clean up the edges of a saved piece, and go back', async ({ page }) => {
  await page.goto('/#wardrobe')
  // Dark pants on a white strip, as an older cutout could look.
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 500
    const x = c.getContext('2d')!
    x.fillStyle = '#fbfbfb'
    x.fillRect(140, 100, 212, 300)
    x.fillStyle = '#222226'
    x.fillRect(150, 100, 200, 300)
    return c.toDataURL('image/png').split(',')[1]!
  })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Add piece').click()
  await page.locator('input[type=file]').first().setInputFiles({ name: 'pants.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await expect(page.getByRole('dialog').locator('img[src^="blob:"]').first()).toBeVisible()
  await button('Bottoms').last().click()
  await button('Pants').click()
  await page.getByLabel('Name', { exact: true }).fill('Black pants')
  await button('Add to wardrobe').click()
  const picture = card(page, 'Black pants').locator('img')
  const width = () => picture.evaluate((i: HTMLImageElement) => i.naturalWidth)
  await expect.poll(width).toBeGreaterThan(205)
  const old = await width()

  await menu(card(page, 'Black pants'), 'Clean up the edges')
  await expect.poll(width).toBeLessThan(old - 7)
  await reload(page)
  await expect.poll(width).toBeLessThan(old - 7)
  await menu(card(page, 'Black pants'), 'Back to the old edges')
  await expect.poll(width).toBe(old)
  await reload(page)
  await expect.poll(width).toBe(old)
})

test('a form asks before it closes, but only if something was filled in', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const question = page.getByRole('dialog', { name: 'Leave without saving?' })
  await button('Add piece').click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button('Add piece').click()
  await choose(page, 'T-shirt')
  await page.getByLabel('Name', { exact: true }).fill('Almost lost')
  await page.keyboard.press('Escape')
  await expect(question).toBeVisible()
  await button('Keep editing').click()
  await expect(question).toHaveCount(0)
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Almost lost')
  await page.getByRole('button', { name: 'Add to wardrobe' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(card(page, 'Almost lost')).toBeVisible()
})

test('a new fit never opens a saved one, and deleted pieces leave an unfinished fit', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const tab = (name: string) => page.locator('.tabs').getByRole('button', { name, exact: true }).click()
  const pick = (name: string) => page.locator('.pick', { hasText: name })
  await add(page, 'White tee', 'T-shirt')
  await add(page, 'Blue jeans', 'Jeans')
  await button('New fit').click()
  await tab('Top')
  await pick('White tee').click()
  await button('Name and save').click()
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Saved one')
  await button('Save fit').click()
  await card(page, 'Saved one').locator('.tile').click()
  await button('Edit').click()
  await expect(page.getByRole('heading', { name: 'Edit fit' })).toBeVisible()
  await page.goBack()
  await button('New fit').click()
  await expect(page.getByRole('heading', { name: 'New fit' })).toBeVisible()
  await expect(button('Change White tee')).toHaveCount(0)

  await tab('Top')
  await pick('White tee').click()
  await tab('Bottoms')
  await pick('Blue jeans').click()
  await page.goto('/#wardrobe')
  await menu(card(page, 'Blue jeans'), 'Delete')
  await page.getByRole('button', { name: /^Delete/ }).last().click()
  await expect(card(page, 'Blue jeans')).toHaveCount(0)
  await button('New fit').click()
  await expect(button('Change White tee')).toBeVisible()
  await button('Name and save').click()
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Second one')
  await button('Save fit').click()
  await expect(card(page, 'Second one')).toBeVisible()
  await expect(card(page, 'Saved one')).toBeVisible()
})

test('what goes well with the first piece comes first, and undo covers the look too', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const tab = (name: string) => page.locator('.tabs').getByRole('button', { name, exact: true }).click()
  const pick = (name: string) => page.locator('.pick', { hasText: name })
  for (const [name, type] of [['Red skirt', 'Skirt'], ['Black tights', 'Leggings'], ['Blue jeans', 'Jeans'], ['White tee', 'T-shirt'], ['Grey tee', 'T-shirt'], ['Black jacket', 'Jacket'], ['Long dress', 'Dress']] as const) await add(page, name, type)
  await button('New fit').click()
  await tab('Top')
  await pick('White tee').click()
  await button('+ Second piece').click()
  await expect(page.getByText('What goes well with White tee comes first.')).toBeVisible()
  await expect(page.locator('.pick:not(.none)').first()).toContainText('Black jacket')
  await expect(pick('Grey tee')).toBeVisible()
  await tab('Bottoms')
  await pick('Red skirt').click()
  await button('+ Second piece').click()
  await expect(page.locator('.pick:not(.none)').first()).toContainText('Black tights')
  await expect(pick('Blue jeans')).toBeVisible()
  await pick('Black tights').click()

  const style = async () => (await page.locator('.stage').getAttribute('style')) ?? ''
  const plain = await style()
  await button('Background').click()
  await button('Pattern').click()
  await button('Hearts').click()
  await button('Done').click()
  expect(await style()).not.toBe(plain)
  await button('Undo the last change').click()
  await expect.poll(style).toBe(plain)
  await expect(button('Change Black tights')).toBeVisible()

  await tab('Full body')
  await pick('Long dress').click()
  await expect(page.getByRole('status').filter({ hasText: 'came off' })).toContainText(/Red skirt and Black tights|Black tights and Red skirt/)
})

test('the types on offer follow the chosen sizes, and every other type is one tap away', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const types = page.getByRole('group', { name: 'What is it?' })
  const type = (name: string) => types.getByRole('button', { name, exact: true })
  const area = (name: string) => page.getByRole('group', { name: 'Where does it go?' }).getByRole('button', { name }).click()
  await button('Profile').click()
  await button('Settings').click()
  await button('Men’s').click()
  await button('Close').click()
  await settled(page)
  await page.goto('/#wardrobe')
  await page.getByRole('button', { name: 'Add piece' }).click()
  await area('Full body')
  await expect(type('Full suit')).toBeVisible()
  await expect(type('Dress')).toHaveCount(0)
  await button('Show all types').click()
  await expect(type('Dress')).toBeVisible()
  // The search looks in every area, and choosing goes there.
  await page.getByRole('searchbox', { name: 'Search all types' }).fill('chelsea')
  await types.getByRole('button', { name: 'Chelsea boots' }).click()
  await expect(page.getByRole('group', { name: 'Where does it go?' }).getByRole('button', { name: 'Shoes' })).toHaveAttribute('aria-pressed', 'true')
  await expect(type('Chelsea boots')).toHaveAttribute('aria-pressed', 'true')
})

test('someone new sets up a profile once, with a birthday that shows in their calendar', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('/?first')
  await expect(page.getByRole('heading', { name: 'Welcome to My Wardrobe' })).toBeVisible()
  await button('Save').click()
  await expect(page.getByRole('alert')).toContainText('3 to 20')
  await page.getByRole('textbox', { name: 'Username' }).fill('sam_fits')
  await page.getByLabel('Name', { exact: true }).fill('Sam')
  await button('+ Add your birthday').click()
  await button('February').click()
  await expect(button('30')).toHaveCount(0)
  await button(new Date().toLocaleDateString('en-GB', { month: 'long' })).click()
  await button(String(new Date().getDate())).click()
  await button('Save').click()
  await expect(page.getByRole('heading', { name: /, Sam$/ })).toBeVisible()
  await page.getByRole('group', { name: 'Coming up' }).getByRole('button', { name: 'Your birthday' }).click()
  await expect(page.locator('.day[aria-pressed=true]')).toHaveAccessibleName('Today, Your birthday')
  await page.goto('/?first')
  await expect(page.getByRole('heading', { name: /, Sam$/ })).toBeVisible()
})

test('someone new can do it later, and is not asked again', async ({ page }) => {
  await page.goto('/?first')
  await page.getByRole('button', { name: 'Later', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Let’s fill your wardrobe' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Let’s fill your wardrobe' })).toBeVisible()
})

test('add birthdays and events to the calendar, change one, and delete it', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chosen = page.locator('.day[aria-pressed=true]')
  await page.goto('/#outfits')
  await button('Calendar').click()
  await button('Add event').click()
  await button('Save event').click()
  await expect(page.getByRole('alert')).toContainText('Give the event a name')
  await page.getByLabel('What is it?').fill('Wedding')
  await button('Save event').click()
  await expect(chosen).toHaveAccessibleName('Today, Wedding')
  await button('Add event').click()
  await button('Birthday').click()
  await page.getByLabel('Whose birthday?').fill('My sister')
  await button('Save event').click()
  await expect(chosen).toHaveAccessibleName('Today, My sister, Wedding')
  await reload(page)
  await button('Calendar').click()
  // What is being typed goes along to another day, and an empty form closes.
  await button('Add event').click()
  await page.getByLabel('What is it?').fill('Concert')
  await button('Next month').click()
  await page.locator('.day').nth(9).click()
  await expect(page.getByLabel('What is it?')).toHaveValue('Concert')
  await button('Save event').click()
  await expect(chosen).toHaveAccessibleName(/, Concert$/)
  await button('Change Concert').click()
  await button('Delete event').click()
  await button('Delete').click()
  await button('Add event').click()
  await page.locator('.day').nth(12).click()
  await expect(page.getByLabel('What is it?')).toHaveCount(0)
  await button('Previous month').click()
  await page.locator('.day[aria-current]').click()
  // A birthday is there next year too, and a wedding is not.
  for (let n = 0; n < 12; n++) await button('Next month').click()
  await expect(page.locator('.day .mark')).toHaveCount(1)
  for (let n = 0; n < 12; n++) await button('Previous month').click()

  const next = new Date()
  next.setDate(next.getDate() + 3)
  await button('Change Wedding').click()
  await page.getByLabel('Day', { exact: true }).fill(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`)
  await button('Save event').click()
  await expect(chosen).toHaveAccessibleName('Today, My sister')
  await page.locator('.coming').getByRole('button', { name: 'Wedding' }).click()
  await expect(chosen).toHaveAccessibleName(/, Wedding$/)
  await button('Change Wedding').click()
  await button('Delete event').click()
  await button('Delete').click()
  await expect(chosen).not.toHaveAccessibleName(/Wedding/)
})

test('future pieces are searched, filtered and sorted like the wardrobe', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('/#future')
  for (const [name, type, details] of [['Wool coat', 'Coat', { Season: 'Winter' }], ['Blue jeans', 'Jeans', {}], ['Chinos', 'Chinos', { Season: 'Spring' }]] as const) {
    await button('Add piece').first().click()
    await choose(page, type)
    await page.getByLabel('Name', { exact: true }).fill(name)
    for (const [k, v] of Object.entries(details)) await setDetail(page, k, v)
    await page.getByRole('dialog').getByRole('button', { name: 'Add piece' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  const names = () => page.locator('.card strong').allTextContents()
  await button('Bottoms').click()
  expect((await names()).sort()).toEqual(['Blue jeans', 'Chinos'])
  await page.getByRole('group', { name: 'Types' }).getByRole('button', { name: 'Chinos' }).click()
  expect(await names()).toEqual(['Chinos'])
  await button('All').click()
  await page.getByLabel('Search your pieces').fill('winter')
  await expect.poll(names).toEqual(['Wool coat'])
  await page.getByLabel('Search your pieces').fill('')
  await sortBy(page, 'A to Z')
  expect(await names()).toEqual(['Blue jeans', 'Chinos', 'Wool coat'])
  await menu(card(page, 'Chinos'), 'Add to favorites')
  await button('Favorites').click()
  await expect.poll(names).toEqual(['Chinos'])
})

test('the columns of the wardrobe end close together, with the newest pieces at the top', async ({ page }) => {
  for (let n = 1; n <= 9; n++) await add(page, `Tee ${n}`, 'T-shirt')
  for (const width of [390, 1000, 1500]) {
    await page.setViewportSize({ width, height: 900 })
    const gap = () => page.locator('.masonry').evaluate((board) => {
      const ends = new Map<string, number>()
      const boxes = [...board.children].map((c) => c.getBoundingClientRect())
      for (const b of boxes) ends.set(b.left.toFixed(), Math.max(ends.get(b.left.toFixed()) ?? 0, b.bottom))
      return Math.max(...ends.values()) - Math.min(...ends.values()) - Math.max(...boxes.map((b) => b.height))
    })
    await expect.poll(gap).toBeLessThan(23)
    const tops = await page.locator('.masonry > .card').evaluateAll((all) => all.slice(0, 2).map((c) => [c.textContent, (c as HTMLElement).offsetTop]))
    expect(tops).toEqual([[expect.stringContaining('Tee 9'), 0], [expect.stringContaining('Tee 8'), 0]])
  }
})

test('a deleted piece leaves the post, and deleting a posted fit asks about its post', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const posts = () => page.evaluate(() => (JSON.parse(localStorage.getItem('posts') ?? '[]') as { pieces: { type: string }[] }[]).map((p) => p.pieces.length))
  await add(page, 'Red tee', 'T-shirt')
  await add(page, 'Blue jeans', 'Jeans')
  await button('New fit').click()
  await button('Choose top').click()
  await page.locator('.pick', { hasText: 'Red tee' }).click()
  await button('Choose bottoms').click()
  await page.locator('.pick', { hasText: 'Blue jeans' }).click()
  await button('Name and save').click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Sunday')
  await button('Save fit').click()
  await menu(card(page, 'Sunday'), 'Post')
  await expect(page.getByRole('group', { name: 'Arrange your fit' })).toHaveAttribute('aria-busy', 'false')
  await button('Next').click()
  await page.getByRole('textbox', { name: 'Username' }).fill('sam_fits')
  await button('Save').click()
  await expect(page.getByAltText('Your post')).toBeVisible()
  await button('Post').click()
  await expect.poll(posts).toEqual([2])

  await button('Wardrobe').click()
  await menu(card(page, 'Red tee'), 'Delete')
  await expect(page.getByText('It also comes out of: Sunday. Your posts change too.')).toBeVisible()
  await button('Delete for good').click()
  await expect(card(page, 'Red tee')).toHaveCount(0)
  expect(await posts()).toEqual([1])

  await button('Outfits').click()
  await menu(card(page, 'Sunday'), 'Delete')
  await expect(button('Delete only the fit')).toBeVisible()
  await button('Delete fit and post').click()
  await expect(card(page, 'Sunday')).toHaveCount(0)
  expect(await posts()).toEqual([])
})

test('the weather shows once there is a city, and without a connection the page still works', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const weather = page.getByRole('group', { name: 'Weather' })
  const asked: string[] = []
  let works = true
  await page.route('https://*.open-meteo.com/**', (route) => {
    const url = new URL(route.request().url())
    asked.push(url.href)
    if (!works) return route.abort()
    return route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: url.pathname.endsWith('search')
        ? { results: url.searchParams.get('name') === 'Utrecht' ? [{ id: 1, name: 'Utrecht', admin1: 'Utrecht', country: 'Netherlands', latitude: 52.09083, longitude: 5.12222 }] : undefined }
        : { daily: { weather_code: [63], temperature_2m_max: [9.6], temperature_2m_min: [4.2], apparent_temperature_max: [7], precipitation_probability_max: [85] } },
    })
  })
  await add(page, 'White tee', 'T-shirt')
  await add(page, 'Blue jeans', 'Pants')
  await add(page, 'Old jacket', 'Jacket')
  await button('Today').click()
  await expect(page.getByText('A shuffle from your wardrobe')).toBeVisible()
  expect(asked).toEqual([])
  await button('Add your city for the weather').click()
  await page.getByLabel('Your city').fill('Nowhere')
  await button('Search').click()
  await expect(page.getByText('Nothing found.')).toBeVisible()
  await page.getByLabel('Your city').fill('Utrecht')
  await button('Search').click()
  await button('Utrecht, Netherlands').click()
  await expect(weather).toContainText('10° 4° Rain')
  await expect(weather).toContainText('Something warm that can take rain.')
  await expect(page.getByText('Picked for today’s weather')).toBeVisible()
  await expect(page.getByRole('region', { name: 'How about this?' }).getByLabel(/Old jacket/)).toBeVisible()
  // Only the rough position goes out.
  expect(asked.at(-1)).toContain('latitude=52.1&longitude=5.1&')

  works = false
  await page.evaluate(() => localStorage.removeItem('weather'))
  await reload(page)
  await expect(weather).toContainText('No weather right now')
  await expect(page.getByText('A shuffle from your wardrobe')).toBeVisible()
  await weather.getByRole('button').first().click()
  await button('Remove my city').click()
  await expect(button('Add your city for the weather')).toBeVisible()
})

test('download a backup of everything', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await add(page, 'White tee', 'T-shirt')
  await add(page, 'Blue jeans', 'Pants')
  await button('New fit').click()
  await button('Choose top').click()
  await page.locator('.pick', { hasText: 'White tee' }).click()
  await button('Name and save').click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Sunday')
  await button('Save fit').click()
  await expect(card(page, 'Sunday')).toBeVisible()
  await button('Profile').click()
  await button('Settings').click()
  const saving = page.waitForEvent('download')
  await button('Download a backup').click()
  const file = await saving
  expect(file.suggestedFilename()).toMatch(/^My wardrobe \d{4}-\d\d-\d\d\.zip$/)
  await expect(page.getByText('Your backup is ready')).toBeVisible()
  const { readFile } = await import('node:fs/promises')
  const text = (await readFile(await file.path())).toString('latin1')
  for (const part of ['My wardrobe.html', 'wardrobe.json', 'Fits/Sunday.', 'Blue jeans']) expect(text).toContain(part)
})

test('insights show what is worn a lot, what waits for a turn, and the colors', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const region = (name: string) => page.getByRole('region', { name })
  await add(page, 'Red tee', 'T-shirt')
  await add(page, 'Blue jeans', 'Jeans')
  await add(page, 'Blue shirt', 'T-shirt')
  await button('Insights').click()
  await expect(region('What you wear most')).toContainText('I’m wearing this')
  await expect(region('Give these a turn')).toHaveCount(0)

  await button('New fit').click()
  await button('Choose top').click()
  await page.locator('.pick', { hasText: 'Red tee' }).click()
  await button('Name and save').click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Sunday')
  await button('Save fit').click()
  await button('Calendar').click()
  await button('Choose a fit').click()
  await page.getByRole('dialog').locator('.card', { hasText: 'Sunday' }).click()
  await button('I wore this').click()
  await expect(button('✓ Worn')).toBeVisible()

  await button('Wardrobe').click()
  await button('Insights').click()
  await expect(region('What you wear most')).toContainText('You wore 1 of your 3 pieces')
  await expect(region('What you wear most').locator('.card')).toContainText(['Red teeWorn once'])
  await expect(region('Give these a turn').locator('.card')).toHaveCount(2)
  await button('Blue: 2 pieces').click()
  await expect(region('Your colors').locator('.card')).toHaveCount(2)
  await region('Your colors').locator('.card', { hasText: 'Blue jeans' }).getByRole('button').first().click()
  await expect(page.getByRole('dialog', { name: 'Blue jeans' })).toBeVisible()
})

test('ask friends about two fits, answer theirs, and talk under a post', async ({ page }) => {
  await page.goto('/#wardrobe')
  await add(page, 'White tee', 'T-shirt')
  await add(page, 'Black tee', 'T-shirt')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog').last()
  for (const [piece, name] of [['White tee', 'Sunday'], ['Black tee', 'Monday']]) {
    await menu(card(page, piece!), 'Build a fit with this')
    await button('Name and save').click()
    await page.getByRole('textbox', { name: 'Name', exact: true }).fill(name!)
    await button('Save fit').click()
    await expect(card(page, name!)).toBeVisible()
    await button('Wardrobe').click()
  }
  const question = { ...friend('alex', true, '2026-12-20'), posts: [{ id: 'q', name: 'For dinner?', caption: '', pieces: [], created_at: '2026-12-20T10:00:00Z', photoUrl: DOT, second: { photo: '', photoUrl: DOT, names: ['Red', 'Blue'] } }] }
  await page.evaluate((w) => localStorage.setItem('friends', JSON.stringify(w)), {
    people: [question, friend('robin', true, '2026-12-21')],
    ties: { alex: 'following' },
    votes: { q: { robin: 1 } },
    comments: [{ id: 'c', postId: 'q', by: 'robin', text: 'Red for sure', at: '2026-12-20T11:00:00Z' }],
  })
  await page.goto('/#friends')
  await button('Choose a username').click()
  await page.getByRole('textbox', { name: 'Username' }).fill('sam')
  await button('Save').click()

  // The numbers only show after choosing, and the choice can be changed.
  const post = page.getByRole('article')
  await expect(post).not.toContainText('vote')
  await post.getByRole('button', { name: 'Choose Blue' }).click()
  await expect(post.getByRole('button', { name: 'Choose Blue, 1 vote' })).toHaveAttribute('aria-pressed', 'true')
  await post.getByRole('button', { name: 'Choose Red, 1 vote' }).click()
  await expect(post.getByRole('button', { name: 'Choose Red, 2 votes' })).toBeVisible()

  await post.getByRole('button', { name: 'Comments on For dinner?' }).click()
  await expect(dialog.getByText('Red for sure')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Send' })).toBeDisabled()
  await dialog.getByLabel('Your comment').fill('Agreed')
  await dialog.getByRole('button', { name: 'Send' }).click()
  const said = dialog.getByRole('listitem')
  await expect(said).toHaveCount(2)
  // Only one's own comment can be deleted here.
  await expect(said.first().getByRole('button', { name: 'More options' })).toHaveCount(0)
  await menu(said.last(), 'Delete comment')
  await button('Delete').click()
  await expect(said).toHaveCount(1)
  await button('Close').click()
  await expect(post.getByRole('button', { name: 'Comments on For dinner?' })).toHaveText('1')

  await page.getByRole('button', { name: /Can’t decide/ }).click()
  await expect(dialog.getByRole('button', { name: 'Ask friends' })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Sunday' }).click()
  await dialog.getByRole('button', { name: 'Monday' }).click()
  await button('Which one for tonight?').click()
  await dialog.getByRole('button', { name: 'Ask friends' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(card(page, 'Which one for tonight?').locator('img')).toHaveCount(2)

  // Friends answer.
  await page.evaluate(() => {
    const id = JSON.parse(localStorage.getItem('posts')!)[0].id
    const w = JSON.parse(localStorage.getItem('friends')!)
    const at = new Date().toISOString()
    localStorage.setItem('friends', JSON.stringify({ ...w, votes: { ...w.votes, [id]: { alex: 2, robin: 2 } }, comments: [...w.comments, { id: 'd', postId: id, by: 'alex', text: 'The black one', at }], news: [{ id: 'n', kind: 'vote', by: 'alex', at, postId: id, choice: 2 }, { id: 'm', kind: 'comment', by: 'alex', at, postId: id, text: 'The black one' }, { id: 'o', kind: 'answer', by: 'alex', at, postId: 'q', text: 'Red it is' }] }))
  })
  await reload(page)
  await page.goto('/#news')
  await expect(page.locator('.news')).toHaveCount(3)
  await page.getByRole('button', { name: /answered under their post “Red it is”/ }).click()
  await expect(dialog.getByRole('heading', { name: 'For dinner?' })).toBeVisible()
  await button('Close').click()
  await expect(page.locator('.news', { hasText: 'commented on' })).toContainText('The black one')
  await page.getByRole('button', { name: /chose “Monday”/ }).click()
  await expect(dialog.getByText('Alex, Robin')).toBeVisible()
  // The person's own question can't be answered, but a tap brings a fit forward and says what is in it.
  await dialog.getByRole('button', { name: /^Look at Sunday/ }).click()
  await expect(dialog.getByRole('button', { name: /^Look at Sunday/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog.getByRole('list', { name: 'In Sunday' }).getByRole('listitem').first()).toBeVisible()
  await dialog.getByRole('button', { name: /^Look at Monday/ }).click()
  await expect(dialog.getByRole('list', { name: 'In Monday' }).getByRole('listitem').first()).toBeVisible()
  await menu(dialog.getByRole('listitem').filter({ hasText: 'The black one' }), 'Delete comment')
  await button('Delete').click()
  await expect(dialog.getByText('Nobody has said anything yet.')).toBeVisible()
  await button('Close').click()
  for (const [address, width] of [['friends', 320], ['friends', 360], ['friends', 1200], ['news', 360]] as const) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto(`/#${address}`)
    if (address === 'friends') await expect(page.getByRole('button', { name: /Can’t decide/ })).toBeVisible()
    const wide = () => page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).map((e) => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().right)}`).concat(document.documentElement.scrollWidth > innerWidth ? ['page ' + document.documentElement.scrollWidth] : []).slice(-9))
    // The new width can take a moment to settle. If something stays too wide, this names it.
    await expect.poll(wide, `${address} at ${width}`).toEqual([])
  }
})

test('share a picture of a fit without posting it', async ({ page }) => {
  await page.goto('/#wardrobe')
  await add(page, 'White tee', 'T-shirt')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await menu(card(page, 'White tee'), 'Build a fit with this')
  await button('Name and save').click()
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Sunday')
  await button('Save fit').click()
  await menu(card(page, 'Sunday'), 'Share')
  const waiting = page.waitForEvent('download')
  await button('Save picture').click()
  const file = await waiting
  expect(file.suggestedFilename()).toBe('Sunday.png')
  // Chats show see-through pictures on black, so this one is filled.
  const corner = await page.getByRole('img', { name: 'Sunday' }).evaluate((img: HTMLImageElement) => {
    const c = document.createElement('canvas')
    const ctx = c.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    return [...ctx.getImageData(2, 2, 1, 1).data]
  })
  expect(corner[3]).toBe(255)
  expect(corner.slice(0, 3)).not.toEqual([0, 0, 0])
  expect(await page.evaluate(() => localStorage.getItem('posts'))).toBeNull()
})

test('a sheet keeps its X in sight, closes from outside, and asks before typed text is lost', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  await page.goto('/#profile')
  await button('Settings').click()
  await dialog.evaluate((d) => d.scrollTo(0, d.scrollHeight))
  await expect(button('Close')).toBeInViewport({ ratio: 1 })
  await button('A week before').click()
  await expect(button('A week before')).toHaveAttribute('aria-pressed', 'true')
  await page.mouse.click(195, 15)
  await expect(dialog).toHaveCount(0)

  await page.goto('/#buy')
  await button('Set a budget').or(button('Add the first one')).first().waitFor()
  await page.goto('/#ideas')
  await page.getByRole('button', { name: /Add/ }).first().click()
  await page.getByLabel('Name', { exact: true }).fill('Rainy day')
  await page.mouse.click(195, 8)
  await expect(page.getByRole('heading', { name: 'Leave without saving?' })).toBeVisible()
  await button('Keep editing').click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Rainy day')
  await expect(dialog).toHaveCount(1)
  await page.mouse.click(195, 8)
  await button('Leave').click()
  await expect(dialog).toHaveCount(0)
})

test('the version stays at the bottom of the screen on a short page', async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 900 })
  await page.goto('/#news')
  const line = (await page.locator('.version').boundingBox())!
  expect(line.y + line.height).toBeGreaterThan(880)
  const main = (await page.locator('main').boundingBox())!
  expect(line.x + line.width / 2).toBeCloseTo(main.x + main.width / 2, 0)
})

/** Saves a fit with these pieces, and what the last step fills in. */
async function saveFit(page: Page, name: string, pieces: Record<string, string>, more?: () => Promise<void>) {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.locator('.plus').click()
  for (const [step, piece] of Object.entries(pieces)) {
    await button(step).click()
    await page.locator('.pick', { hasText: piece }).click()
  }
  await button('Name and save').click()
  await page.getByLabel('Name', { exact: true }).fill(name)
  await more?.()
  await button('Save fit').click()
  await expect(card(page, name)).toBeVisible()
}

test('a fit has a description and tags, which the search and the filters use', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  await add(page, 'White tee', 'T-shirt')
  await add(page, 'Wool coat', 'Coat', { Season: 'Winter' })
  await saveFit(page, 'Plain day', { Top: 'White tee' })
  await saveFit(page, 'Cold dinner', { Top: 'Wool coat' }, async () => {
    // Winter comes from the coat, and Date is added by hand.
    const occasion = page.getByRole('group', { name: 'Occasion' })
    await expect(page.getByRole('group', { name: 'Season' }).getByRole('button', { name: 'Winter' })).toHaveAttribute('aria-pressed', 'true')
    for (const on of await occasion.locator('[aria-pressed=true]').all()) await on.click()
    await occasion.getByRole('button', { name: 'Date' }).click()
    await page.getByLabel('Description').fill('With the red bag')
  })
  await reload(page)
  await page.getByLabel('Search your fits').fill('red bag')
  await expect(page.locator('.card strong')).toHaveText(['Cold dinner'])
  await page.getByLabel('Search your fits').fill('')
  const filter = page.getByRole('group', { name: 'Filter by season or occasion' })
  await filter.getByRole('button', { name: 'Winter' }).click()
  await filter.getByRole('button', { name: 'Date' }).click()
  await expect(page.locator('.card strong')).toHaveText(['Cold dinner'])
  await filter.getByRole('button', { name: 'Any' }).click()
  await expect(page.locator('.card')).toHaveCount(2)
  await card(page, 'Cold dinner').click()
  await expect(dialog).toContainText('With the red bag')
  await expect(dialog.getByRole('group', { name: 'Made for' })).toHaveText('WinterDate')
  // Another version starts with everything, gets a new name, and leaves the first one alone.
  await menu(dialog, 'Make another version')
  await expect(page.getByRole('heading', { name: 'Another version' })).toBeVisible()
  await button('Top').click()
  await page.locator('.pick', { hasText: 'White tee' }).click()
  await button('Name and save').click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Cold dinner 2')
  await expect(page.getByLabel('Description')).toHaveValue('With the red bag')
  await button('Save fit').click()
  await expect(page.locator('.card')).toHaveCount(3)
})

test('a day holds several fits, each for its event, with ideas that suit it', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-30T10:00'))
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  await add(page, 'White tee', 'T-shirt')
  await add(page, 'Blue jeans', 'Pants')
  await add(page, 'Black blazer', 'Blazer', { Occasion: 'Formal' })
  await saveFit(page, 'Easy', { Top: 'White tee', Bottoms: 'Blue jeans' })
  await saveFit(page, 'Fancy', { Top: 'Black blazer' })
  await button('Calendar').click()
  for (const name of ['Wedding', 'Gym']) {
    await button('Add event').click()
    await page.getByLabel('What is it?').fill(name)
    await button('Save event').click()
  }
  await button('Fit ideas for Wedding').click()
  await expect(dialog.getByRole('button', { name: 'Formal' })).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog.getByRole('region', { name: 'Suits it best' }).locator('.card strong')).toHaveText(['Fancy'])
  await dialog.getByRole('region', { name: 'Suits it best' }).locator('.card').click()
  const use = page.getByRole('group', { name: 'What is this fit for?' })
  await expect(use.getByRole('button', { name: 'Wedding' })).toHaveAttribute('aria-pressed', 'true')
  await button('Add another fit').click()
  await expect(dialog.locator('.card')).toHaveCount(1)
  await dialog.locator('.card', { hasText: 'Easy' }).click()
  await expect(button('Today: Fancy, Easy, Gym, Wedding')).toBeVisible()

  // Both cards can come to the front, and each is worn by itself.
  const fits = page.getByRole('group', { name: 'Fits of this day' })
  await fits.getByRole('button', { name: 'Easy' }).click()
  await use.getByRole('button', { name: 'Gym' }).click()
  await expect(use.getByRole('button', { name: 'Gym' })).toHaveAttribute('aria-pressed', 'true')
  await button('I wore this').click()
  await expect(button('Today: Fancy, Easy, worn, Gym, Wedding')).toBeVisible()
  await reload(page)
  await button('Calendar').click()
  await expect(button('Today: Fancy, Easy, worn, Gym, Wedding')).toBeVisible()
  // The card behind shows at the edge, where it can be tapped.
  const behind = (await button('Show Easy').boundingBox())!
  await button('Show Easy').click({ position: { x: behind.width - 14, y: 34 } })
  await expect(button('Open Easy')).toBeVisible()
  await button('Take off this day').click()
  await expect(button('Today: Fancy, Gym, Wedding')).toBeVisible()
  await button('Wardrobe').click()
  await sortBy(page, 'Worn most')
  await expect(card(page, 'White tee')).toContainText('Not worn yet')

  // Without its event, the fit stays.
  await button('Outfits').click()
  await button('Calendar').click()
  await button('Change Wedding').click()
  await button('Delete event').click()
  await button('Delete').click()
  await expect(button('Today: Fancy, Gym')).toBeVisible()
  await expect(use.getByRole('button')).toHaveText(['Gym'])
})

test('plan a week by tapping fits or dragging them onto days', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-30T10:00'))
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await add(page, 'White tee', 'T-shirt')
  await add(page, 'Blue jeans', 'Pants')
  await saveFit(page, 'Easy', { Top: 'White tee' })
  await saveFit(page, 'Office', { Bottoms: 'Blue jeans' })
  await button('Calendar').click()
  await button('Plan the week').click()
  await expect(page.locator('.day')).toHaveCount(7)
  await expect(page.getByRole('heading', { name: '28 December to 3 January' })).toBeVisible()
  const fit = (name: string) => page.locator('.cards button', { hasText: name })
  await fit('Easy').click()
  await expect(button('Today: Easy')).toBeVisible()
  await expect(fit('Easy')).toHaveAttribute('aria-pressed', 'true')
  await fit('Easy').click()
  await expect(page.locator('.day[aria-current]')).toHaveAccessibleName('Today')

  await fit('Office').scrollIntoViewIfNeeded()
  const from = (await fit('Office').boundingBox())!
  const to = (await page.locator('[data-day="2027-01-02"]').boundingBox())!
  await page.mouse.move(from.x + 40, from.y + 50)
  await page.mouse.down()
  await page.mouse.move(from.x + 40, from.y - 20, { steps: 4 })
  await expect(page.locator('.mini.held')).toBeVisible()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 6 })
  await expect(page.locator('.day.over')).toHaveAttribute('data-day', '2027-01-02')
  await page.mouse.up()
  await expect(button('Saturday 2 January 2027: Office')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.mini.held')).toHaveCount(0)
  await button('Next week').click()
  await expect(page.getByRole('heading', { name: '4 to 10 January' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('the feed holds friends and the person’s own posts, with reactions, rings and quick answers', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const today = new Date().toISOString()
  const recent = (id: string) => ({ ...friend(id, true, '2026-12-20'), posts: [{ ...friend(id, true, '').posts[0]!, created_at: today }] })
  await page.evaluate(([w, today]) => {
    localStorage.setItem('friends', JSON.stringify(w))
    localStorage.setItem('profile', JSON.stringify({ username: 'sam', name: 'Sam', about: '', open: false }))
    localStorage.setItem('posts', JSON.stringify([{ id: 'own', name: 'Monday', caption: '', photo: '', pieces: [], created_at: today }]))
  }, [{ people: [recent('alex')], ties: { alex: 'following' }, faces: { 'alex-1': { alex: [1] } } }, today] as const)
  await page.goto('/#friends')
  await reload(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const post = (name: string) => page.getByRole('article', { name })
  const dialog = page.getByRole('dialog').last()
  await expect(post('Monday')).toContainText('You')

  // Reactions count, and go away with a second press.
  const fire = post('alex fit').getByRole('button', { name: 'Fire' })
  await expect(fire).toHaveText('🔥1')
  await fire.click()
  await expect(fire).toHaveText('🔥2')
  await expect(fire).toHaveAttribute('aria-pressed', 'true')
  await reload(page)
  await expect(fire).toHaveText('🔥2')
  await fire.click()
  await expect(fire).toHaveText('🔥1')

  // Whoever posted it can keep the numbers to themselves.
  const quiet = (on: boolean) => page.evaluate((on) => {
    const w = JSON.parse(localStorage.getItem('friends')!)
    localStorage.setItem('friends', JSON.stringify({ ...w, people: w.people.map((p: object) => ({ ...p, quiet: on })) }))
  }, on)
  await quiet(true)
  await reload(page)
  await expect(fire).toHaveText('🔥')
  await quiet(false)
  await reload(page)
  await expect(fire).toHaveText('🔥1')

  // On a wide page, a comment needs no window.
  await post('alex fit').getByLabel('Your comment').fill('Lovely')
  await post('alex fit').getByRole('button', { name: 'Send' }).click()
  await expect(post('alex fit').getByRole('listitem')).toHaveText([/Lovely/])

  // Opening the newest post takes the ring off, for good.
  await button('Alex, new post').click()
  await expect(dialog.getByRole('heading', { name: 'alex fit' })).toBeVisible()
  await button('Close').click()
  await expect(button('Alex')).toBeVisible()
  await reload(page)
  await expect(button('Alex')).toBeVisible()

  // Liked posts are found in the profile.
  await post('alex fit').getByRole('button', { name: 'Like' }).click()
  await button('Profile').filter({ visible: true }).click()
  await button('Settings').click()
  await button('Only I see how many').click()
  await expect(button('Only I see how many')).toHaveAttribute('aria-pressed', 'true')
  await button('Close').click()
  await settled(page)
  await button('Liked').click()
  await expect(card(page, 'alex fit')).toBeVisible()
})

test('three posts can be pinned, and a cover is kept', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem('profile', JSON.stringify({ username: 'sam', name: 'Sam', about: '', open: false }))
    localStorage.setItem('posts', JSON.stringify([5, 4, 3, 2, 1].map((n) => ({ id: `p${n}`, name: `Fit ${n}`, caption: '', photo: '', pieces: [], created_at: `2026-12-0${n}T10:00:00Z` }))))
  })
  await page.goto('/#profile')
  await reload(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const first = page.locator('.card').first()
  await menu(card(page, 'Fit 1'), 'Pin to the top')
  await expect(first).toContainText('Fit 1')
  for (const n of [2, 3]) await menu(card(page, `Fit ${n}`), 'Pin to the top')
  await expect(page.getByTitle('Pinned')).toHaveCount(3)
  await menu(card(page, 'Fit 4'), 'Pin to the top')
  await expect(page.getByText('You can pin three posts')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByTitle('Pinned')).toHaveCount(3)
  await reload(page)
  await expect(page.getByTitle('Pinned')).toHaveCount(3)

  await button('Cover').click()
  const covers = page.getByRole('group', { name: 'Pick a cover' })
  await covers.getByRole('button').nth(1).click()
  await expect(covers.getByRole('button').nth(1)).toHaveAttribute('aria-pressed', 'true')
  const picture = await cutOutPicture(page)
  await covers.locator('input').setInputFiles({ name: 'c.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') })
  await expect(covers.locator('[aria-pressed=true]')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(covers).toHaveCount(0)
  await reload(page)
  await expect(page.locator('.banner img')).toHaveAttribute('src', /^blob:/)
  // Going back leaves the preview and stays on the profile.
  await button('How others see you').click()
  await expect(page.getByRole('group', { name: 'Who is looking' })).toBeVisible()
  await page.goBack()
  await expect(button('Cover')).toBeVisible()
})

test('on a wide page, notifications are a panel in which one can answer', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.evaluate((w) => {
    const at = new Date().toISOString()
    localStorage.setItem('friends', JSON.stringify({ ...w, comments: [{ id: 'c', postId: 'own', by: 'alex', text: 'Which shoes?', at }], news: [
      { id: '1', kind: 'like', by: 'alex', at, postId: 'own' },
      { id: '2', kind: 'like', by: 'robin', at, postId: 'own' },
      { id: '3', kind: 'comment', by: 'alex', at, postId: 'own', text: 'Which shoes?', commentId: 'c' },
      { id: '4', kind: 'follower', by: 'robin', at },
      { id: '5', kind: 'reaction', by: 'robin', at, postId: 'own', face: 1 },
    ] }))
    localStorage.setItem('profile', JSON.stringify({ username: 'sam', name: 'Sam', about: '', open: false }))
    localStorage.setItem('posts', JSON.stringify([{ id: 'own', name: 'Monday', caption: '', photo: '', pieces: [], created_at: at }]))
  }, { people: [friend('alex', true, '2026-12-20'), friend('robin', true, '2026-12-21')], followers: { alex: true, robin: true } })
  await reload(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const bell = page.getByRole('button', { name: /^Notifications/ }).filter({ visible: true })
  const panel = page.getByRole('region', { name: 'Notifications' })
  await bell.click()
  await expect(panel.locator('.news')).toHaveCount(4)
  await expect(panel.locator('.news').filter({ hasText: /Alex and Robin liked|Robin and Alex liked/ })).toHaveCount(1)
  await expect(panel.locator('.news', { hasText: 'sent 🔥 for “Monday”' })).toHaveCount(1)
  // The page below stays what it was.
  await expect(page).toHaveURL(/#wardrobe$/)

  await button('Reply').click()
  await panel.getByLabel('Your comment').fill('The red ones')
  await panel.getByRole('button', { name: 'Send' }).click()
  await expect(panel.getByText('You answered: The red ones')).toBeVisible()
  await button('Follow robin back').click()
  await expect(button('Follow robin back')).toHaveCount(0)

  // A comment opens its post, and closing that comes back to the panel.
  await panel.getByRole('button', { name: /commented on/ }).click()
  await expect(page.locator('.lit')).toContainText('Which shoes?')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(panel).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await bell.click()
  await expect(panel).toBeVisible()
  await page.goBack()
  await expect(panel).toHaveCount(0)
  await bell.click()
  await button('Outfits').filter({ visible: true }).click()
  await expect(panel).toHaveCount(0)
  await expect(page).toHaveURL(/#outfits$/)
})
