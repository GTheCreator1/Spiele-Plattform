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

test('Mehrere Freunde direkt bei der Raumerstellung auswählen und einladen', async ({ browser, baseURL }) => {
  const contexts = await Promise.all(Array.from({ length: 3 }, () => browser.newContext({ baseURL })))
  try {
    const [host, kim, alex] = await Promise.all(contexts.map(context => context.newPage())) as [import('@playwright/test').Page, import('@playwright/test').Page, import('@playwright/test').Page]
    for (const [page,name] of [[host,'Georg'],[kim,'Kim'],[alex,'Alex']] as const) {
      await page.goto('./#/freunde')
      await page.getByLabel('Dein Spitzname').fill(name)
      await page.getByRole('button',{name:'Profil erstellen'}).click()
      await expect(page.getByText('Für Freunde erreichbar')).toBeVisible({timeout:15000})
    }
    const hostCode = await host.getByLabel('Dein Freundescode').inputValue()
    for (const [page,name] of [[kim,'Kim'],[alex,'Alex']] as const) {
      const code = await page.getByLabel('Dein Freundescode').inputValue()
      for (const [target,alias,key] of [[host,name,code],[page,'Georg',hostCode]] as const) {
        await target.getByLabel('Name deines Freundes').fill(alias)
        await target.getByLabel('Freundescode',{exact:true}).fill(key)
        await target.getByRole('button',{name:'Freund hinzufügen'}).click()
        await expect(target.getByRole('region',{name:'Freundesliste'}).getByText(alias,{exact:true})).toBeVisible()
      }
    }
    await host.goto('./#/spiele/theslibbi')
    await host.getByLabel('Spielerplätze').selectOption('3')
    await expect(host.getByLabel('Spitzname')).toHaveValue('Georg')
    await host.getByRole('checkbox',{name:/Kim/}).check()
    await host.getByRole('checkbox',{name:/Alex/}).check()
    await host.getByRole('button',{name:'Raum erstellen & 2 einladen'}).click()
    for (const page of [kim,alex]) await expect(page.getByText('Georg lädt dich ein')).toBeVisible({timeout:25000})
    await expect(host.getByText('Kim: Einladung zugestellt')).toBeVisible()
    await expect(host.getByText('Alex: Einladung zugestellt')).toBeVisible()
    for (const [page,name] of [[kim,'Kim'],[alex,'Alex']] as const) {
      await page.getByRole('button',{name:'Annehmen'}).click()
      await expect(page.getByText('Warte auf die Freigabe des Hosts.')).toBeVisible({timeout:15000})
      await host.getByRole('button',{name:'Gast '+name+' zulassen'}).click()
      await expect(page.getByText('Mit dem Host verbunden.')).toBeVisible()
      await page.getByRole('button',{name:'Bereit',exact:true}).click()
    }
    await host.getByRole('button',{name:'Partie starten',exact:true}).click()
    await expect(kim.getByRole('heading',{name:'Level 1 von 10'})).toBeVisible()
    await expect(alex.getByRole('heading',{name:'Level 1 von 10'})).toBeVisible()
  } finally { await Promise.all(contexts.map(context=>context.close())) }
})
