// Deathloom fork: the PoE2 data (several MB) loads the first time something
// needs it (PoE2 price check, PoE2 market search), once per window.
import { AppConfig } from '@/web/Config'
import { addMissingMessages } from '@/web/i18n'
import { init as initPoe2Data } from '@/poe2/assets/data'

let dataLoad: Promise<void> | undefined

export function loadPoe2Data (): Promise<void> {
  dataLoad ??= Promise.all([
    initPoe2Data(AppConfig().language),
    addMissingMessages(`${import.meta.env.BASE_URL}data/poe2/en/app_i18n.json`)
  ]).then(() => undefined)
    .catch((e) => { dataLoad = undefined; throw e })
  return dataLoad
}
