import { expect, test } from '@playwright/test'

test('a page explains itself once, and again when asked', async ({ page }) => {
  await page.goto('#wardrobe')
  const guide = page.getByRole('region', { name: 'About Wardrobe' })
  await expect(guide).toContainText('Every piece you own')
  await guide.getByRole('button', { name: 'Got it' }).click()
  await expect(guide).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('Your wardrobe is empty')).toBeVisible()
  await expect(guide).toHaveCount(0)

  const ask = page.getByRole('button', { name: 'About this page' })
  await ask.click()
  await expect(guide).toBeVisible()
  await ask.click()
  await expect(guide).toHaveCount(0)

  // The others still have theirs, until all are hidden.
  await page.goto('#buy')
  await page.getByRole('region', { name: 'About To buy' }).getByRole('button', { name: 'Hide all guides' }).click()
  for (const [hash, name] of [['outfits', 'Outfits'], ['ideas', 'Ideas'], ['future', 'Future pieces'], ['friends', 'Friends']]) {
    await page.goto(`#${hash}`)
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await expect(page.getByRole('region', { name: `About ${name}` })).toHaveCount(0)
  }
})

test('the help page opens at an area, finds answers and brings the guides back', async ({ page }) => {
  await page.goto('#ideas')
  await page.getByRole('button', { name: 'More help' }).click()
  await expect(page.getByRole('heading', { name: 'Help', exact: true })).toBeVisible()
  await expect(page.getByText('An idea shows the fits you made from it.')).toBeInViewport()
  await expect(page.getByText('Every piece you own, in one place.')).toBeVisible()

  const search = page.getByRole('searchbox', { name: 'Search the help' })
  await search.fill('forgot password')
  await expect(page.getByText('you get a link by email')).toBeVisible()
  await expect(page.getByText('What the signs mean')).toHaveCount(0)
  await search.fill('zebra')
  await expect(page.getByText('Nothing about “zebra” yet.')).toBeVisible()
  await search.fill('')
  await page.getByText('Where do I start?').click()
  await expect(page.getByText('Add five to ten pieces')).toBeVisible()

  await page.goto('#ideas')
  await page.getByRole('button', { name: 'Got it' }).click()
  await page.locator('.version').getByRole('button', { name: 'Help' }).click()
  await page.getByRole('button', { name: 'Show all guides again' }).click()
  await page.goBack()
  await expect(page.getByRole('region', { name: 'About Ideas' })).toBeVisible()
})

test('the settings lead to the help', async ({ page }) => {
  await page.goto('#profile')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /^Help and about/ }).click()
  await page.getByRole('button', { name: /^Help and questions/ }).click()
  await expect(page.getByRole('heading', { name: 'Help', exact: true })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Help and about' })).toBeVisible()
  await page.goBack()
  await page.goBack()
  await expect(page.getByRole('region', { name: 'About Profile' })).toBeVisible()
})
