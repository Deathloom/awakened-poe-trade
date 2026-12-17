// Deathloom fork: the PoE2 data (several MB) loads the first time something
// needs it (PoE2 price check, PoE2 market search), once per window.
import { AppConfig } from '@/web/Config'
import { addMissingMessages } from '@/web/i18n'
import { init as initPoe2Data, poe2DataLang } from '@/poe2/assets/data'

let dataLoad: Promise<void> | undefined
let loaded = false

// Deathloom fork (W1): true once the data is in, so the instant card can parse sync
export function poe2DataReady (): boolean {
  return loaded
}

export function loadPoe2Data (): Promise<void> {
  const lang = poe2DataLang(AppConfig().language)
  dataLoad ??= Promise.all([
    initPoe2Data(lang),
    addMissingMessages(`${import.meta.env.BASE_URL}data/poe2/en/app_i18n.json`),
    // backlog idea 7: the PoE2 price check's own words in Korean, Russian or Chinese
    lang !== 'en' ? addMissingMessages(`${import.meta.env.BASE_URL}data/poe2/${lang}/app_i18n.json`, lang) : Promise.resolve()
  ]).then(() => { loaded = true })
    .catch((e) => { dataLoad = undefined; throw e })
  return dataLoad
}
