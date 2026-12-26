import { expect, type Page, test } from '@playwright/test'

const card = (page: Page, name: string) => page.locator('.card', { hasText: name })

/** A red square on a see-through ground, like a cut-out shop picture. */
const cutOutPicture = (page: Page) =>
  page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 200
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#d8412f'
    ctx.fillRect(50, 50, 100, 60)
    return c.toDataURL('image/png').split(',')[1]!
  })

async function add(page: Page, name: string, type: string, details: Record<string, string> = {}) {
  await page.getByRole('button', { name: 'Add clothes' }).click()
  await page.getByLabel('What is it?').selectOption({ label: type })
  await page.getByLabel('Name', { exact: true }).fill(name)
  for (const [k, v] of Object.entries(details)) {
    if (!(await page.getByLabel(k, { exact: true }).count())) await page.getByRole('button', { name: `+ ${k}` }).click()
    await page.getByLabel(k, { exact: true }).fill(v)
  }
  await page.getByRole('button', { name: 'Add to wardrobe' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test.beforeEach(async ({ page }) => {
  await page.goto('')
  await expect(page.getByText('Your wardrobe is empty')).toBeVisible()
})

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
  await page.reload()
  await expect(card(page, 'Blue tee')).toBeVisible()

  await card(page, 'Winter hat').click()
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await page.getByRole('button', { name: 'Remove for good' }).click()
  await expect(page.locator('.card')).toHaveCount(2)
})

test('add your own type and your own detail', async ({ page }) => {
  await page.getByRole('button', { name: 'Add clothes' }).click()
  await page.getByLabel('What is it?').selectOption('+')
  await page.getByRole('textbox', { name: 'New type' }).fill('Cardigan')
  await page.getByLabel('Where does it go?').selectOption('outer')
  await page.getByRole('button', { name: 'Add this type' }).click()
  await page.getByRole('button', { name: '+ Your own' }).click()
  await page.getByLabel('Name of the detail').fill('Season')
  await page.getByRole('button', { name: 'Add this detail' }).click()
  await page.getByLabel('Season', { exact: true }).fill('Winter')
  await page.getByRole('button', { name: 'Add to wardrobe' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await add(page, 'Second one', 'Cardigan', { Season: 'Autumn' })
  await expect(page.locator('.card')).toHaveCount(2)
})

test('a photo is trimmed and kept', async ({ page }) => {
  const buffer = Buffer.from(await cutOutPicture(page), 'base64')
  await page.getByRole('button', { name: 'Add clothes' }).click()
  await page.locator('input[type=file]').setInputFiles({ name: 'red.png', mimeType: 'image/png', buffer })
  await expect(page.getByRole('button', { name: 'Cut out' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Add to wardrobe' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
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
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-look', 'light')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})

test('build a fit with layers and socks, then edit, copy and delete it', async ({ page }) => {
  for (const [name, type] of [['White tee', 'T-shirt'], ['Denim jacket', 'Jacket'], ['Blue jeans', 'Pants'], ['Red sneakers', 'Sneakers'], ['White socks', 'Socks']] as const) await add(page, name, type)
  const flat = (names: string) => page.getByRole('img', { name: `Outfit: ${names}`, exact: true })
  const pick = (name: string) => page.locator('.pick', { hasText: name }).click()
  const button = (name: string) => page.getByRole('button', { name, exact: true })

  await button('New fit').click()
  await button('Next: top').click()
  await pick('White tee')
  await button('Over it').click()
  await pick('Denim jacket')
  await button('Hide jacket').click()
  await expect(flat('White tee')).toBeVisible()
  await button('Next: bottoms').click()
  await pick('Blue jeans')
  await button('Next: shoes').click()
  await pick('Red sneakers')

  // The phone's back button must not lose the fit.
  await page.goBack()
  await button('New fit').click()
  await button('Shoes').first().click()
  await button('Socks').click()
  await pick('White socks')
  const all = 'Blue jeans, White tee, Denim jacket, White socks, Red sneakers'
  await expect(flat(all)).toBeVisible()
  await button('Save').click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Weekend')
  await button('Save fit').click()
  await expect(card(page, 'Weekend')).toBeVisible()

  await page.reload()
  await card(page, 'Weekend').click()
  await button('Copy').click()
  await expect(page.locator('.card')).toHaveCount(2)
  await card(page, 'Weekend copy').click()
  await button('Edit').click()
  await button('Top').click()
  await pick('White tee')
  await button('Save').click()
  await page.getByRole('textbox', { name: 'Name' }).fill('No tee')
  await button('Save fit').click()
  await card(page, 'No tee').click()
  await expect(page.getByRole('dialog').getByRole('img')).toHaveAccessibleName('Outfit: Blue jeans, Denim jacket, White socks, Red sneakers')
  await button('Delete').click()
  await button('Delete for good').click()
  await expect(page.locator('.card')).toHaveCount(1)

  // Removing a piece says which fits it comes out of.
  await button('Wardrobe').click()
  await card(page, 'White tee').click()
  await button('Remove').click()
  await expect(page.getByText('It also comes out of: Weekend.')).toBeVisible()
})

test('keep a to-buy list and move what is bought to the wardrobe', async ({ page }) => {
  const row = (name: string) => page.locator('.list li', { hasText: name })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const tick = (name: string) => page.getByRole('checkbox', { name: `Bought ${name}` })
  const save = async (name: string) => {
    await button(name).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }

  await button('To buy').click()
  await button('Add to list').click()
  await page.getByLabel('What is it?').selectOption({ label: 'Jacket' })
  await page.getByLabel('Name', { exact: true }).fill('Rain jacket')
  await button('One more').click()
  await page.getByLabel('Note or link').fill('For autumn https://shop.example/jacket')
  await page.getByRole('dialog').getByRole('button', { name: 'Add to list' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button('Add to list').click()
  await page.getByLabel('What is it?').selectOption({ label: 'Boots' })
  await page.getByLabel('Name', { exact: true }).fill('Black boots')
  const picture = Buffer.from(await cutOutPicture(page), 'base64')
  await page.locator('input[type=file]').setInputFiles({ name: 'boots.png', mimeType: 'image/png', buffer: picture })
  await expect(button('Cut out')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Add to list' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await expect(page.getByText('3 pieces to go')).toBeVisible()
  await expect(row('Rain jacket')).toContainText('2 to buy · For autumn')
  await expect(row('Rain jacket').getByRole('link')).toHaveAttribute('href', 'https://shop.example/jacket')

  // What is on the list is not in the wardrobe, and cannot be put in a normal fit.
  await button('Wardrobe').click()
  await expect(page.getByText('Your wardrobe is empty')).toBeVisible()
  await button('New fit').click()
  await button('Shoes').first().click()
  await expect(page.getByText('Nothing here yet')).toBeVisible()
  await button('Close').click()
  await button('To buy').click()

  // One of two jackets: the other stays on the list.
  await tick('Rain jacket').click()
  await expect(row('Rain jacket')).toContainText('1 of 2 bought')
  await row('Rain jacket').getByRole('button', { name: 'Move to wardrobe' }).click()
  await page.getByLabel('Brand', { exact: true }).fill('Nike')
  await save('Add to wardrobe')
  await expect(page.getByText('Rain jacket is in your wardrobe now.')).toBeVisible()
  await expect(page.getByText('2 pieces to go')).toBeVisible()

  // The last one leaves the list and keeps its picture.
  await tick('Black boots').click()
  await expect(tick('Black boots')).toBeChecked()
  await page.reload()
  await row('Black boots').getByRole('button', { name: 'Move to wardrobe' }).click()
  await save('Add to wardrobe')
  await expect(row('Black boots')).toHaveCount(0)
  await button('Wardrobe').click()
  await expect(page.locator('.card')).toHaveCount(2)
  await expect(card(page, 'Black boots').locator('img')).toBeVisible()

  await button('To buy').click()
  await row('Rain jacket').getByRole('button', { name: /Rain jacket/ }).first().click()
  await button('Remove').click()
  await save('Really remove?')
  await expect(page.getByText('Nothing to buy')).toBeVisible()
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
  await page.getByRole('button', { name: 'Add clothes' }).click()
  await page.locator('input[type=file]').setInputFiles({ name: 'jumper.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(photo, 'base64') })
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
