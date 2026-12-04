// Deathloom fork (F4): the atlas tree map (and the atlas tree data, ~170 kB) is
// loaded the first time the Atlas panel is shown instead of with every window,
// like the charts (ui/LazyChart.ts). (4 Dec 2026) GGG's newest atlas export is
// swapped in first when the app has one (atlas-latest.ts).
import { defineAsyncComponent } from 'vue'

export default defineAsyncComponent(async () => {
  const { loadLatestAtlas } = await import('./atlas-latest')
  await loadLatestAtlas()
  return await import('./AtlasTreeMap.vue')
})
