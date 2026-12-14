import { expect, test } from '@playwright/test'
import { createRoom } from './room'

test('Freundescodes bleiben gespeichert und ermöglichen eine direkte Spieleinladung mit Host-Freigabe', async ({ browser, baseURL }) => {
  const contexts = await Promise.all([browser.newContext({ baseURL }), browser.newContext({ baseURL })])
  try {
    const [host, guest] = await Promise.all(contexts.map((context) => context.newPage())) as [import('@playwright/test').Page, import('@playwright/test').Page]
    for (const [page, name] of [[host, 'Georg'], [guest, 'Kim']] as const) {
      await page.goto('./#/freunde')
      await page.getByLabel('Dein Spitzname').fill(name)
      await page.getByRole('button', { name: 'Profil erstellen' }).click()
      await expect(page.getByText('Für Freunde erreichbar')).toBeVisible({ timeout: 15_000 })
    }
    const hostCode = await host.getByLabel('Dein Freundescode').inputValue()
    const guestCode = await guest.getByLabel('Dein Freundescode').inputValue()
    for (const [page, alias, code] of [[host, 'Kim', guestCode], [guest, 'Georg', hostCode]] as const) {
      await page.getByLabel('Name deines Freundes').fill(alias)
      await page.getByLabel('Freundescode', { exact: true }).fill(code)
      await page.getByRole('button', { name: 'Freund hinzufügen' }).click()
      await expect(page.getByRole('region', { name: 'Freundesliste' }).getByText(alias, { exact: true })).toBeVisible()
    }
    await guest.reload()
    await expect(guest.getByLabel('Dein Freundescode')).toHaveValue(guestCode)
    await expect(guest.getByRole('region', { name: 'Freundesliste' }).getByText('Georg', { exact: true })).toBeVisible()
    await expect(guest.getByText('Für Freunde erreichbar')).toBeVisible({ timeout: 15_000 })
    await createRoom(host, 'Georg', 'theslibbi', 2)
    await host.getByRole('link', { name: 'Freunde direkt einladen' }).click()
    await expect(host.getByText('Für Freunde erreichbar')).toBeVisible({ timeout: 15_000 })
    await host.getByRole('button', { name: 'Einladen', exact: true }).click()
    await expect(guest.getByText('Georg lädt dich ein')).toBeVisible({ timeout: 20_000 })
    await guest.getByRole('button', { name: 'Annehmen' }).click()
    await expect(guest.getByText('Warte auf die Freigabe des Hosts.')).toBeVisible({ timeout: 15_000 })
    await host.getByRole('link', { name: 'Zum Spielraum', exact: true }).click()
    await host.getByRole('button', { name: 'Gast Kim zulassen' }).click()
    await expect(guest.getByText('Mit dem Host verbunden.')).toBeVisible()
    await guest.getByRole('button', { name: 'Bereit', exact: true }).click()
    await host.getByRole('button', { name: 'Partie starten', exact: true }).click()
    await expect(guest.getByRole('heading', { name: 'Level 1 von 12' })).toBeVisible()
  } finally { await Promise.all(contexts.map((context) => context.close())) }
})
